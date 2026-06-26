import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';

const stripeKey = process.env.STRIPE_SECRET_KEY || '';
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
const stripe = stripeKey ? new Stripe(stripeKey, { apiVersion: '2023-10-16' as any }) : null;

export async function POST(req: NextRequest) {
  if (!stripe || !webhookSecret) {
    console.warn("Stripe ou Stripe Webhook Secret non configurés. Événement ignoré.");
    return NextResponse.json({ message: "Webhook ignoré (non configuré)" }, { status: 200 });
  }

  try {
    const rawBody = await req.text();
    const signature = req.headers.get('stripe-signature') || '';

    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err: any) {
      console.error(`Erreur de signature de webhook Stripe:`, err.message);
      return NextResponse.json({ error: `Signature invalide: ${err.message}` }, { status: 400 });
    }

    console.log(`Événement Stripe reçu : ${event.type}`);

    // Handle different Stripe events
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const customerEmail = session.customer_details?.email;
        const planType = session.metadata?.plan; // 'oneshot' or 'subscription'

        console.log(`Paiement réussi pour ${customerEmail}. Plan: ${planType}. ID Session: ${session.id}`);

        // TODO: Enregistrer l'état d'abonnement dans votre base de données (ex: Supabase / PostgreSQL)
        // Exemple :
        // await db.users.update({ where: { email: customerEmail }, data: { membership: planType } });
        
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        console.log(`Abonnement résilié. ID: ${subscription.id}`);

        // TODO: Mettre à jour l'utilisateur dans la base de données
        // await db.users.update({ where: { stripeSubscriptionId: subscription.id }, data: { membership: 'free' } });
        
        break;
      }

      default:
        console.log(`Événement non géré : ${event.type}`);
    }

    return NextResponse.json({ received: true }, { status: 200 });

  } catch (error: any) {
    console.error("Erreur de traitement du webhook Stripe:", error);
    return NextResponse.json(
      { error: error.message || "Une erreur est survenue lors du traitement du webhook." },
      { status: 500 }
    );
  }
}

