---
title: From failing pipelines to owning my first rollout
date: 2026-12-21
category: Automation
description: Two terms on Nokia’s NDR team. I learned infrastructure by chasing failed deployments, then owned Debian support for an endpoint monitoring agent.
tags: [nokia, ci-cd, robot-framework, jenkins, linux]
order: 1
---

In January 2026, I joined Nokia's NDR team in Ottawa as an Automation Engineer Intern. The team works on a cybersecurity product, and part of it is an endpoint monitoring agent: software that runs on the machines it protects and reports what it sees.

I stayed for two four-month terms. The first one taught me how deployments break. In the second, I was the one responsible for making one work.

## Learning infrastructure from failed deployments

My first job was keeping the CI/CD pipelines healthy and growing the Robot Framework regression suite the team used for end-to-end and acceptance testing. I added Python and Robot Framework test cases that checked how our containerized services behaved, including their security checks.

Writing tests was the part I expected. Figuring out why a pipeline had gone red was the part I didn't.

Often, the code wasn't the problem. A cluster on Nokia's cloud platform had simply run out of disk space because log files had piled up. Fixing it meant finding which logs were filling the disk and working out what I could safely clear. Other failures sent me digging into Linux filesystems, Docker and networking, and into what a container actually sees when it starts.

That changed how I read a failed build. I used to assume red meant broken code. Now I check the environment too: disk, network, permissions. Code only runs as well as the machine under it lets it.

## Going past the test suite

Little by little, I started fixing problems instead of only reporting them.

One fix was in our setup scripts. Provisioning on Kubernetes and OpenShift kept failing, and the cause was wrong RBAC permissions and namespace and context settings. Until those were right, nothing that depended on the environment could even start.

I also built my first real tool: a Go CLI with six commands (add, remove, list, mode, status and sync) for managing IP blocklists and allowlists through the product's REST API. Every change fetched the current list, changed it and pushed it back as one operation, so a failed call couldn't leave a list half-written. I shipped it with five unit-test suites, plus integration and end-to-end tests. Testing my own tool felt different from testing someone else's: this time, every failure was mine.

## Owning the Debian rollout

For my second term, I was given an entire epic.

Our endpoint monitoring agent already supported Red Hat Enterprise Linux and Rocky Linux. My job was to add Debian. On paper, that's one more line in a support matrix. In practice, it touched everything from the package to the labs.

I started with the package the third-party vendor sent us and worked out what it needed from the system around it. Debian packages and configures software differently from the Red Hat family, so I couldn't assume that what worked on Rocky would work there. I integrated the agent into our existing infrastructure, then tested each capability it was supposed to support and checked how it behaved when deployed.

The last piece was a Jenkins pipeline that deploys the agent to our labs. The goal was a repeatable installation: one job that runs the same way every time.

<p class="callout"><strong>50%</strong> less time spent on installation workflows, from the rollout and the new Jenkins pipeline.</p>

## What changed for me

When I started, I thought of software as code. By the end, I thought of it as code plus everything that has to be true for that code to run: the disk, the network, the permissions, the package and the pipeline.

Four months earlier, I was trying to understand why a deployment had failed. By the end of my second term, I was responsible for making sure the next one succeeded.

My next internship took me to a much bigger system. That story is in [The certificate renewed. Why didn't the service?](/blog/the-certificate-renewed/)
