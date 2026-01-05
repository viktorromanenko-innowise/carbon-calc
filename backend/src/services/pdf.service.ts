import PDFDocument from 'pdfkit';
import { Pool } from 'pg';

export class PdfService {
  constructor(private db: Pool) {}

  // Словарь для перевода технических ключей в красивые названия
  private readonly LABEL_MAP: Record<string, string> = {
    'natural_gas': 'Natural Gas',
    'heating_oil': 'Heating Oil',
    'coal_hard': 'Hard Coal',
    'petrol_fleet': 'Company Fleet (Petrol)',
    'diesel_fleet': 'Company Fleet (Diesel)',
    'diesel_gen': 'Generators (Diesel)',
    'ref_r407c': 'Refrigerant R407C',
    'ref_r32': 'Refrigerant R32',
    'ref_r410a': 'Refrigerant R410A',
    'electricity': 'Electricity Consumption',
    'district_heating': 'District Heating',
    'water_supply': 'Water Supply',
    'paper_eco': 'Eco-labeled Paper',
    'paper_standard': 'Standard Paper',
    'wastewater': 'Wastewater Treatment',
    'waste_paper': 'Paper Waste Recycling',
    'waste_electronics': 'Electronic Waste',
    'flight_short': 'Short-haul Flight (<480km)',
    'flight_long': 'Long-haul Flight (>480km)',
    'train': 'Train Travel'
  };

  async generateReport(calculationId: string): Promise<PDFKit.PDFDocument> {
    const result = await this.db.query(`
      SELECT 
        c.total_co2e,
        u.email,
        f.scope,
        f.item_key,
        ci.user_input_value,
        ci.calculated_co2e,
        f.unit
      FROM calculations c
      JOIN users u ON c.user_id = u.id
      JOIN calculation_items ci ON ci.calculation_id = c.id
      JOIN emission_factors f ON ci.factor_id = f.id
      WHERE c.id = $1
      ORDER BY f.scope ASC, ci.calculated_co2e DESC
    `, [calculationId]);

    const doc = new PDFDocument({ margin: 50 });
    const total = parseFloat(result.rows[0]?.total_co2e || 0).toFixed(2);

    // --- Дизайн отчета ---
    
    // Заголовок
    doc.fillColor('#333333').fontSize(24).text('Carbon Footprint Report', { align: 'left' });
    doc.fontSize(10).fillColor('#666666').text(`Generated on: ${new Date().toLocaleDateString()}`);
    doc.text(`Company/User: ${result.rows[0]?.email || 'N/A'}`);
    doc.moveDown(2);

    // Главная карточка с итогом
    doc.rect(50, doc.y, 510, 60).fill('#3f51b5');
    doc.fillColor('white').fontSize(18).text('Total Annual Emissions', 70, doc.y + 15, { continued: true });
    doc.fontSize(22).text(`: ${total} kg CO2e`, { align: 'right' });
    
    doc.fillColor('black').moveDown(4);

    // Таблица данных
    doc.fontSize(16).text('Detailed Breakdown', { underline: false });
    doc.moveTo(50, doc.y).lineTo(560, doc.y).stroke('#DDDDDD');
    doc.moveDown();

    // Группировка и вывод строк
    result.rows.forEach(row => {
      const label = this.LABEL_MAP[row.item_key] || row.item_key;
      const scopeLabel = row.scope.replace('_', ' ').toUpperCase();
      
      // Рисуем строку
      doc.fontSize(10).fillColor('#3f51b5').text(`${scopeLabel}`, { continued: true });
      doc.fillColor('#333333').text(` | ${label}`, { continued: true });
      
      doc.fillColor('#666666').text(` (${row.user_input_value} ${row.unit})`, { align: 'left', continued: true });
      doc.fillColor('#333333').text(`  ${parseFloat(row.calculated_co2e).toFixed(2)} kg CO2e`, { align: 'right' });
      
      doc.moveDown(0.5);
      doc.moveTo(50, doc.y).lineTo(560, doc.y).stroke('#EEEEEE');
      doc.moveDown(0.5);
    });

    // Футер
    doc.fontSize(8).fillColor('#999999').text(
      'This report was generated automatically based on provided activity data and official emission factors.',
      50, 730, { align: 'center' }
    );

    doc.end();
    return doc;
  }
}