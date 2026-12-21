---
title: 'From scratch to AI agents to a consulting agency'
date: 2026-12-21
description: Building a multi-tenant SaaS side project, learning sales and marketing, and working toward software, AI agents and, eventually, a consulting agency. With a homelab at the finish line.
tags: [entrepreneurship, saas, side-project, ai]
category: Entrepreneurship
order: 3
---

I am actively building SaaS products from the ground up, combining software engineering, cloud infrastructure, and intelligent automation to solve real business problems. This side hustle is not only about shipping code. It is about learning how to turn a technical idea into something people will actually pay for, and about where I want that path to end.

## What I am building

My first venture is a **multi-tenant SaaS platform for the barbering industry**. The goal is to help independent barbers and barbershops keep customers coming back: digital loyalty programs, personalized reminders, and automated engagement, without asking them to rip out the booking tools they already use (Booksy, Fresha, Square, and the rest).

Customers get a simple way to track progress toward rewards. Barbers get visibility into who is active, who is slipping away, and who is one visit away from a perk. I am treating it as a real product, not a portfolio demo: multi-tenant data model, transactional loyalty logic, and room to grow into more retention features over time.

## Under the hood

I want full ownership of the stack, from the interface to the deployment story:

- **Mobile:** React Native, Expo, TypeScript
- **Backend:** Spring Boot, REST APIs, scheduled jobs for reminders
- **Data:** PostgreSQL, loyalty ledger, tenant isolation
- **Ops:** Docker Compose, AWS (EC2, S3 for backups), with a long-term move toward **self-hosting everything on my own homelab** 😎

Stripe handles barber subscriptions. Twilio and email handle nudges when customers go quiet. The architecture is deliberately boring where it matters so I can spend energy on product and customers instead of fighting infrastructure fires, until the homelab experiment is ready to take over.

## Beyond CRUD: AI agents

Alongside the product, I am exploring how **AI agents** can automate the repetitive parts of running a small SaaS business: drafting outreach, summarizing pilot feedback, suggesting retention campaigns, or handling internal ops that do not need a human in the loop every time.

The endgame is not "chatbot on the website." It is **software plus agents** that let a small team, or one person, operate like a much larger one. That experience is what I want to productize later for other businesses.

## Where this is heading

The long-term vision is a **software and AI consulting agency**: design and build tailored SaaS, wire in automation where it pays off, and run or hand off the systems once they are stable.

A simple roadmap in my head:

- **Build:** ship products that solve a concrete pain (retention for barbers is the first bet).
- **Automate:** use agents and workflows to reduce manual work for operators and for me.
- **Scale:** help other businesses do the same: custom apps, integrations, and infra they can trust.

## A great product is still not enough

The part nobody warns you about in engineering courses is **distribution**.

Coming from a software background, my instinct is to perfect the architecture, the schema, the deployment pipeline. That work matters. But **building something valuable and convincing people that it is valuable are two different struggles**. Marketing and sales are a separate skill set.

When you are deep in the product, it is easy to assume features will sell themselves. A barber at the end of a long day does not care about your loyalty ledger. They care whether more regulars will walk through the door next month and whether this is worth another subscription on top of what they already pay.

This project forced me into questions I was not trained for:

- Who is the buyer, and how do they describe the problem in their own words?
- Why should they trust a new tool next to the booking app they already use?
- What is the smallest pilot that still proves value?
- How do you follow up without being annoying?
- What counts as success first: a signed-up shop, a paid month, or five barbers who confirm visits every week?

None of that is fixed with another refactor. It takes conversations, positioning, persistence, and getting comfortable with "not yet."

I still believe in building well. Solid types, clear domain boundaries, and operable infra are how you **keep** trust after someone says yes. But **distribution has to run in parallel**. A good product with no path to the right people stays invisible. Loud marketing with a weak product burns trust.

**Building the product is only half the battle.** Getting people to notice it, try it, pay for it, and come back is the other half, and this side hustle has been my classroom for that half.

## Closing

I am not pretending to be a sales expert yet. I am an engineer who chose to build in public, talk to real users, and treat go-to-market as something you practice.

If you are building on the side too: ship something small, talk to people early, and do not wait until the code is perfect to learn whether anyone wants it. The keyboard will still be there when you get back.

From scratch, to agents, to a consulting agency. And maybe one day, all of it humming on a rack in the basement. That is the arc I am working on.
