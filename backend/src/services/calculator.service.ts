import { Pool } from 'pg';

export class CalculatorService {
  constructor(private db: Pool) {}

  /**
   * Инициализация нового расчета или получение существующего для email
   */
  async getOrCreateCalculation(email: string) {
      // 1. Ищем или создаем юзера
      let userRes = await this.db.query('SELECT id FROM users WHERE email = $1', [email]);
      let userId;

      if (userRes.rows.length === 0) {
          const newUser = await this.db.query('INSERT INTO users (email) VALUES ($1) RETURNING id', [email]);
          userId = newUser.rows[0].id;
      } else {
          userId = userRes.rows[0].id;
      }

      // 2. Ищем последний активный расчет
      const calcRes = await this.db.query(
          'SELECT id, total_co2e FROM calculations WHERE user_id = $1 AND status = $2 ORDER BY created_at DESC LIMIT 1',
          [userId, 'draft']
      );

      let calculationId;
      let totalResult = 0;
      let savedData: Record<string, number> = {};

      if (calcRes.rows.length > 0) {
          calculationId = calcRes.rows[0].id;
          totalResult = Number(calcRes.rows[0].total_co2e) || 0;

          // 3. Подтягиваем данные, если они есть
          const itemsRes = await this.db.query(
              `SELECT ef.item_key, ci.user_input_value 
              FROM calculation_items ci
              JOIN emission_factors ef ON ci.factor_id = ef.id
              WHERE ci.calculation_id = $1`,
              [calculationId]
          );

          itemsRes.rows.forEach(row => {
              savedData[row.item_key] = parseFloat(row.user_input_value);
          });
      } else {
          // Если расчета нет, создаем новый
          const newCalc = await this.db.query(
              'INSERT INTO calculations (user_id, status) VALUES ($1, $2) RETURNING id',
              [userId, 'draft']
          );
          calculationId = newCalc.rows[0].id;
      }

      return { calculationId, totalResult, savedData };
  }

  /**
   * Расчет конкретного Scope (области охвата)
   */
  async calculateScope(calculationId: string, scope: string, items: { key: string, value: any }[]) {
    // Удаляем старые записи этого Scope для данной калькуляции, чтобы избежать дублей
    await this.db.query(
      `DELETE FROM calculation_items 
       WHERE calculation_id = $1 
       AND factor_id IN (SELECT id FROM emission_factors WHERE scope = $2)`,
      [calculationId, scope]
    );

    for (const item of items) {
      // Интерпретируем пустые значения, null и undefined как 0
      const numericValue = Number(item.value) || 0;

      // Если введено 0, не создаем лишнюю запись в БД
      if (numericValue === 0) continue;

      // Получаем коэффициенты из справочника
      const factorRes = await this.db.query(
        'SELECT * FROM emission_factors WHERE item_key = $1 AND scope = $2',
        [item.key, scope]
      );

      if (factorRes.rows.length > 0) {
        const f = factorRes.rows[0];

        // Превращаем строковые значения из PG в числа
        const energyFactor = parseFloat(f.energy_factor) || 1;
        const co2Factor = parseFloat(f.co2_factor) || 0;
        const ch4Factor = parseFloat(f.ch4_factor) || 0;
        const n2oFactor = parseFloat(f.n2o_factor) || 0;
        const gwpCh4 = parseInt(f.gwp_ch4) || 28;
        const gwpN2o = parseInt(f.gwp_n2o) || 265;

        // ЛОГИКА ИЗ EXCEL:
        // 1. Перевод в энергию (например, м3 -> ГДж)
        const totalEnergy = numericValue * energyFactor;

        // 2. Расчет выбросов каждого газа в эквиваленте CO2 (GWP)
        const co2Val = totalEnergy * co2Factor;
        const ch4Val = totalEnergy * ch4Factor * gwpCh4;
        const n2oVal = totalEnergy * n2oFactor * gwpN2o;

        const itemTotalCo2e = co2Val + ch4Val + n2oVal;

        // 3. Сохранение детального результата строки
        await this.db.query(
          `INSERT INTO calculation_items (calculation_id, factor_id, user_input_value, calculated_co2e, details)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            calculationId, 
            f.id, 
            numericValue, 
            itemTotalCo2e, 
            JSON.stringify({ co2: co2Val, ch4: ch4Val, n2o: n2oVal, energy: totalEnergy })
          ]
        );
      }
    }

    // ОБНОВЛЕНИЕ ИТОГА: Считаем сумму всех айтемов для этой калькуляции
    const totalRes = await this.db.query(
      'SELECT SUM(calculated_co2e) as total FROM calculation_items WHERE calculation_id = $1',
      [calculationId]
    );

    const newTotal = parseFloat(totalRes.rows[0].total) || 0;

    await this.db.query(
      'UPDATE calculations SET total_co2e = $1 WHERE id = $2',
      [newTotal, calculationId]
    );

    return { total_co2e: newTotal };
  }

  /**
   * Сброс расчета (Reset)
   */
  async resetCalculation(calculationId: string) {
    // Полное удаление айтемов из базы
    await this.db.query('DELETE FROM calculation_items WHERE calculation_id = $1', [calculationId]);
    // Обнуление итога
    await this.db.query('UPDATE calculations SET total_co2e = 0 WHERE id = $1', [calculationId]);
}

  
}