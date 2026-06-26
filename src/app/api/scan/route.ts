import { NextRequest, NextResponse } from 'next/server';
import { quickAudit, deepAudit } from '@/lib/audit-engine';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const url = searchParams.get('url');
    const deep = searchParams.get('deep') === 'true';

    if (!url) {
      return NextResponse.json(
        { error: "Le paramètre 'url' est obligatoire." },
        { status: 400 }
      );
    }

    const report = deep ? await deepAudit(url) : await quickAudit(url);
    return NextResponse.json(report);

  } catch (error: any) {
    console.error("Erreur dans GET /api/scan:", error);
    return NextResponse.json(
      { error: error.message || "Une erreur est survenue lors du diagnostic de site." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const url = body.url;
    const deep = body.deep === true;

    if (!url) {
      return NextResponse.json(
        { error: "Le champ 'url' est obligatoire dans le corps de la requête." },
        { status: 400 }
      );
    }

    const report = deep ? await deepAudit(url) : await quickAudit(url);
    return NextResponse.json(report);

  } catch (error: any) {
    console.error("Erreur dans POST /api/scan:", error);
    return NextResponse.json(
      { error: error.message || "Une erreur est survenue lors du diagnostic de site." },
      { status: 500 }
    );
  }
}
