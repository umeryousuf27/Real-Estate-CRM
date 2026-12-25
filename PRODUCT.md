# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js 14 (App Router) + TypeScript, Tailwind CSS + shadcn/ui, Supabase (PostgreSQL, Auth, Row Level Security for multi-tenancy), Vercel hosting (free tier), PWA via next-pwa + manifest, push reminders via Supabase Edge Functions. WhatsApp contact uses free `wa.me` deep links with pre-filled templates, not the paid WhatsApp Business API, in v1. User's explicit choice, not delegated.

## Users

Owners, managers, and field agents at Pakistani real-estate agencies, 1–500 users per agency, primarily on mobile phones while in the field (site visits, calls). First agency on the platform: Pruvia Properties (Scheme 33, Karachi), multi-tenant from day one.

## Product Purpose

A multi-tenant CRM that tracks real-estate leads from Meta ads and WhatsApp through follow-up, site visit, and close, replacing scattered WhatsApp threads with one pipeline. Success means leads stop getting lost, follow-ups happen on schedule instead of being forgotten, and the agency can see which stage every lead is in and which ad sources actually convert.

## Positioning

Built around how these agencies actually operate rather than a generic CRM: WhatsApp as the primary channel via free `wa.me` links (no paid messaging API needed), mobile-first for agents who work from their phones in the field, and run on free-tier infrastructure (Supabase + Vercel) instead of enterprise CRM pricing.

## Operating Context

Agents work mostly on mobile, moving between site visits, calls, and WhatsApp conversations. Leads arrive from Meta ad forms and WhatsApp. Follow-ups and meetings are currently tracked manually or not at all; there is no current system of record.

## Capabilities and Constraints

- Multi-tenant via Supabase Row Level Security; one agency's data is isolated from another's.
- Every lead carries a project label and a qualification label (qualified / non-qualified).
- A confirmed site visit moves the lead to "hot" automatically.
- A lead that has visited needs a strong follow-up to collect further details.
- Projects are organised by category and have sub-projects. Each user maintains their own table of projects with custom data per project, configured in personal settings.
- WhatsApp integration in v1 is `wa.me` deep links with pre-filled, editable message templates — no delivery tracking, no paid Business API (planned for v1.2).
- Reminders run through a Supabase Edge Function checking every 15 minutes for follow-ups due soon.
- Installable as a PWA on Android and iOS home screens; offline shell only, not full offline data.
- No CSV import, analytics, document storage, commission tracking, Meta Ads auto-import, inventory management, payment tracking, client portal, AI lead scoring, or multi-agency marketplace in v1 — all are named post-MVP roadmap items (v1.1–v3.0).

## Brand Commitments

Brand blue `#0c93e7`. First tenant: Pruvia Properties. Named projects in use for content/seed data: Chapal Courtyard 3, Arabian Park View, Double A Avenue.

## Evidence on Hand

A full written project plan from the user (dated 2026-12-25) covering tech stack, 10-screen wireframe list, 4-sprint build plan, and database/deployment steps. No code exists yet (empty project directory). No real lead or listing data yet beyond the project names above.

## Product Principles

- Mobile-first: every screen must work for an agent standing at a site visit, not just at a desk.
- Free/low-cost integrations over paid APIs wherever one does the job (WhatsApp links over Business API, Supabase/Vercel free tiers).
- One pipeline view beats scattered WhatsApp history — stage and temperature must be visible at a glance.
- Accountability through reminders, not memory — a follow-up that isn't scheduled doesn't happen.
- Source-of-lead visibility matters from day one, even before paid ad integrations exist, so agencies can judge spend.

## Accessibility & Inclusion

Standard mobile usability and contrast; no WCAG AA commitment and no v1 language requirement beyond English (Urdu UI stays a v1.3 roadmap item, confirmed with the user, not pulled into v1 scope).
