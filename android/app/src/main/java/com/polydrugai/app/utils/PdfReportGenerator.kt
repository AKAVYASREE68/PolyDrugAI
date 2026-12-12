package com.polydrugai.app.utils

import android.graphics.Color
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import com.polydrugai.app.data.model.FormulationPayload
import com.polydrugai.app.data.model.PredictResponse
import java.io.ByteArrayOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object PdfReportGenerator {
    fun buildPredictionPdfBytes(
        title: String,
        researcher: String,
        formulation: FormulationPayload,
        response: PredictResponse
    ): ByteArray {
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
        val page = doc.startPage(pageInfo)
        val canvas = page.canvas

        val headerPaint = Paint().apply { color = Color.rgb(6, 13, 26) }
        canvas.drawRect(0f, 0f, 595f, 88f, headerPaint)

        val titlePaint = Paint().apply {
            color = Color.rgb(34, 211, 238)
            textSize = 18f
            isFakeBoldText = true
        }
        val subPaint = Paint().apply {
            color = Color.rgb(226, 232, 240)
            textSize = 10f
        }
        val sectionPaint = Paint().apply {
            color = Color.rgb(15, 23, 42)
            textSize = 13f
            isFakeBoldText = true
        }
        val bodyPaint = Paint().apply {
            color = Color.rgb(30, 41, 59)
            textSize = 10f
        }
        val mutedPaint = Paint().apply {
            color = Color.rgb(71, 85, 105)
            textSize = 9f
        }

        val timestamp = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(Date())
        canvas.drawText("PolyDrug AI – Controlled Drug Release Report", 32f, 36f, titlePaint)
        canvas.drawText("Title: $title  |  Model: ${response.modelInfo.name}", 32f, 56f, subPaint)
        canvas.drawText("Researcher: $researcher  |  Generated: $timestamp", 32f, 72f, subPaint)

        var y = 116f
        canvas.drawText("1. Model & Scientific Domain Summary", 32f, y, sectionPaint)
        y += 18f
        canvas.drawText(
            "Algorithm: ${response.modelInfo.algorithm} | Test MAE: ${response.modelInfo.reportedTestMae} | RMSE: ${response.modelInfo.reportedTestRmse}",
            32f,
            y,
            bodyPaint
        )
        y += 16f
        canvas.drawText(
            "Domain: PLGA microparticles cumulative release fraction (0-1) at Time > 1.0 day (Ablation C).",
            32f,
            y,
            bodyPaint
        )

        y += 28f
        canvas.drawText("2. Formulation Descriptors & PK Parameters", 32f, y, sectionPaint)
        y += 18f
        val descriptorLines = listOf(
            "Drug MW: ${formulation.drugMw} g/mol  |  TPSA: ${formulation.drugTpsa}  |  LogP: ${formulation.drugLogP}",
            "Polymer MW: ${formulation.polymerMw} kDa  |  LA:GA Ratio: ${formulation.laGa}  |  Particle Size: ${formulation.particleSize} um",
            "Drug Loading: ${formulation.drugLoadingCapacity}  |  Encapsulation Eff.: ${formulation.drugEncapsulationEfficiency}%  |  Surfactant: ${formulation.surfactantPercent}%",
            "KP k/n/R2: ${formulation.kpK} / ${formulation.kpN} / ${formulation.kpR2}  |  Weibull alpha/beta: ${formulation.weibullAlpha} / ${formulation.weibullBeta}"
        )
        descriptorLines.forEach { line ->
            canvas.drawText(line, 32f, y, bodyPaint)
            y += 15f
        }

        y += 18f
        canvas.drawText("3. Predicted Cumulative Release Trajectory", 32f, y, sectionPaint)
        y += 18f
        canvas.drawText("Time (days)      Raw Fraction      Clipped [0-1]      Cumulative (%)", 32f, y, bodyPaint)
        y += 14f
        response.predictions.take(20).forEach { pt ->
            val row = String.format(
                Locale.US,
                "%-15.2f  %-16.4f  %-17.4f  %.2f%%",
                pt.timeDays,
                pt.releaseFractionRaw,
                pt.releaseFractionClipped,
                pt.releasePercent
            )
            canvas.drawText(row, 32f, y, bodyPaint)
            y += 14f
        }

        y += 18f
        val warnText = if (response.warnings.isEmpty()) {
            "Warnings: None (inputs within observed PLGA domain)."
        } else {
            "Warnings: ${response.warnings.joinToString(" | ")}"
        }
        canvas.drawText(warnText.take(110), 32f, y.coerceAtMost(790f), mutedPaint)
        canvas.drawText(
            "Attribution: Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI",
            32f,
            815f,
            mutedPaint
        )

        doc.finishPage(page)
        val out = ByteArrayOutputStream()
        doc.writeTo(out)
        doc.close()
        return out.toByteArray()
    }
}
