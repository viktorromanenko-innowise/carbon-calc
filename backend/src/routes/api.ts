import { Router } from 'express';
import Joi from 'joi';
import { Pool } from 'pg';
import { PdfService } from '../services/pdf.service';
import { CalculatorService } from '../services/calculator.service';


export const createApiRouter = (db: Pool) => {
    const router = Router();
    const calcService = new CalculatorService(db);
    const pdfService = new PdfService(db);

    // Валидация входных данных (числа, не отрицательные)
    const scopeSchema = Joi.object({
        items: Joi.array().items(
            Joi.object({
                key: Joi.string().required(),
                value: Joi.number().min(0).required() // Твое требование: не отрицательные
            })
        ).required()
    });

    // 1. Создание/Получение пользователя и его расчета
    router.post('/init', async (req, res) => {
      try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ error: 'Email is required' });

        const result = await calcService.getOrCreateCalculation(email);
        
        // Важно: возвращаем весь объект result, который содержит calculationId, totalResult и savedData
        res.json(result);
      } catch (err) {
        console.error('Error in /init:', err); // Это покажет реальную ошибку в терминале докера
        res.status(500).json({ error: 'Server error' });
      }
    });

    // 2. Обновление конкретного скоупа
    router.patch('/calculations/:id/scopes/:scope', async (req, res) => {
        const { error } = scopeSchema.validate(req.body);
        if (error) return res.status(400).json({ error: error.details[0].message });

        try {
            const summary = await calcService.calculateScope(req.params.id, req.params.scope, req.body.items);
            res.json(summary);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: 'Calculation failed' });
        }
    });

    router.delete('/calculations/:id/reset', async (req, res) => {
        try {
            await calcService.resetCalculation(req.params.id);
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ error: 'Failed to reset calculation' });
        }
    });

    router.get('/calculations/:id/report', async (req, res) => {
        try {
          const doc = await pdfService.generateReport(req.params.id);
          
          // Устанавливаем заголовки, чтобы браузер понял, что это файл
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', `attachment; filename=carbon-report-${req.params.id}.pdf`);
          
          doc.pipe(res);
        } catch (err) {
          console.error(err);
          res.status(500).send('Error generating PDF');
        }
      });

    return router;
};