---
title: The certificate renewed. Why didn’t the service?
date: 2026-12-21
category: Software Engineering
description: My Software Developer internship on Nokia’s NSP team. Three ways to get a renewed TLS certificate into a running service, and how we tested each one.
tags: [nokia, kubernetes, tls, cert-manager, go, pytest]
order: 2
---

In September 2026, I moved from Nokia's NDR team to NSP as a Software Developer Intern. The internship runs until January 2027, and this is the project that has taught me the most so far.

## A much bigger system

My previous team worked mostly in one repository. NSP runs in a Kubernetes environment with more than 100 pods, many interdependent services, a lot of Helm configuration and a much bigger CI/CD setup. Builds come in two sizes: thin (294 MB) and air-gapped (54 GB).

So I learned it one service at a time: what it talked to, its Helm chart, and how it started when I built it locally with Podman.

My edit-to-deploy loop, from changing code to seeing it run in the lab, took about 45 minutes. With local Make builds and Helm upgrades, I cut it to minutes. That meant many more tries in a day.

<p class="callout">From about <strong>45 minutes</strong> to minutes for each edit-to-deploy cycle.</p>

## The problem

Imagine two services talking to each other over TLS inside Kubernetes. Each one proves its identity with a certificate, and certificates expire. cert-manager renews them automatically and stores the new files in a Kubernetes Secret.

But a new certificate in the Secret doesn't mean the running application uses it. Many applications read their certificate once, at startup, and keep it in memory. Some convert it into another file first. Some need an explicit reload. Some only pick it up when their pod restarts.

So some services kept serving the old certificate until someone restarted them by hand.

It helped me to split "renewal" into four separate questions:

1. Was the certificate renewed?
2. Did the new files reach the pod?
3. Did the running application load them?
4. Does a new connection actually get the new certificate?

cert-manager answers the first one. The other three were our job.

## Three ways to adopt a new certificate

As a team, we settled on three strategies. Which one a service gets depends on what it can do.

![Three timelines compare the strategies. Reload in place: one pod keeps running and swaps to the new certificate. Rolling restart: two pods are replaced one at a time, so one is always Ready. Single-replica restart: the only pod is replaced and there is a short gap with no Ready pod.](/diagrams/renewal-strategies.svg)

### 1. Reload in place

The best case is an application that refreshes its TLS configuration while it runs. When the renewed files appear, it swaps them in, and new connections get the new certificate. The pod never restarts.

Tomcat, Karaf and Spring Boot each do this in their own way. I implemented the Spring Boot side, using Spring SSL bundles so services hot-swap the keystores cert-manager renews. When an application can reload, we prefer this.

### 2. Rolling restart, more than one replica

Some applications can't reload. For those, we designed a small Go controller, built with controller-runtime, and I implemented it. Workloads opt in. The controller watches the Secrets and ConfigMaps they depend on, and when one changes, it updates an annotation on the workload's pod template. Kubernetes sees a changed template and rolls out new pods, which load the renewed certificate when they start.

With more than one replica, the rollout keeps at least one Ready pod while replacements come up. Replicas alone don't guarantee that: the controller only starts the rollout, and the workload's own rollout settings and readiness probe decide how gently it happens.

### 3. Restarting a single replica

Some applications can't reload and run only one pod. The controller rolls that pod too. The replacement starts with the new certificate, but while it starts, no other pod can take traffic. The result is a short interruption.

It's automatic, but it isn't zero downtime.

## Proving it worked

Building the strategies was half the work. The other half was proving, service by service, that renewal worked.

<p class="callout"><strong>81 targets</strong> and <strong>112 TLS listeners</strong> covered by the regression.</p>

I built a pytest regression for certificate renewal. For each target, it runs `cmctl renew` to force a renewal, then checks the result the way that service is supposed to adopt certificates:

- **Reload in place:** open a fresh connection to each listener and check that the served certificate's serial changed, with no restart.
- **Rolling restarts:** wait for the rollout, then check that the new pods serve the renewed certificate.
- **Every listener:** record how long it was unavailable, so a single-replica restart shows up as a measured number instead of a guess.

The biggest lesson: a successful renewal and a successful reload are different events. A renewed Secret only tells you cert-manager did its job. To know what clients get, you have to test from the outside, on a new connection.

## Teaching agents to help

Alongside the certificate work, I've been building reusable skills that let AI agents handle repetitive engineering tasks. I also worked on a Java Spring Boot MCP server with tools that let an agent deploy Helm charts, import images into containerd and debug pods. When should a team give an agent an MCP server instead of a good CLI? That could be a future article.

## The bug that taught me TLS

Certificates were renewing, workloads were reacting, and the regression was checking the results.

Then something unexpected happened.

A certificate had been renewed successfully. The application was running. Kubernetes showed the updated material. Yet new database connections were failing.

Restarting the application made the problem disappear.

Finding the cause taught me more about the TLS handshake than I expected.

The most useful clue was a single word in a log message: `received`.

<p class="teaser"><a href="/after-hours/the-key-stayed-behind/" data-locked-link>Curious what went wrong? Enter the Bug Graveyard</a></p>
