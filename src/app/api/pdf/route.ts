import { NextRequest, NextResponse } from 'next/server';
import { generatePDFReport } from '@/lib/pdf-generator';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { companyName, websiteUrl, auditReport, documentAudit, registerData } = body;

    if (!companyName || !websiteUrl) {
      return NextResponse.json(
        { error: "Les champs 'companyName' et 'websiteUrl' sont obligatoires pour générer le rapport." },
        { status: 400 }
      );
    }

    // Generate the PDF using our Puppeteer service
    const pdfBuffer = await generatePDFReport({
      companyName,
      websiteUrl,
      auditReport,
      documentAudit,
      registerData
    });

    // Format safe filename
    const safeName = companyName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // Remove accents
      .replace(/[^a-z0-9]+/g, "-") // Replace spaces/special with hyphens
      .replace(/(^-|-$)+/g, ""); // Trim hyphens

    // Return the PDF buffer directly with headers triggering download
    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="rapport-rgpd-${safeName}.pdf"`,
        'Content-Length': pdfBuffer.length.toString()
      }
    });

  } catch (error: any) {
    console.error("Erreur dans /api/pdf:", error);
    return NextResponse.json(
      { error: error.message || "Une erreur est survenue lors de la génération du rapport PDF." },
      { status: 500 }
    );
  }
}
