# ImpoundTanaw: Impound Lot Records

**Developer:** Jon Maurice Sernande (BSIT-3C) · **Users:** Impound officer, Cashier  
**Final pull request deadline:** Friday, December 4

---

## Problem statement

The municipal impound lot keeps seized motorcycles and tricycles for traffic violations. Owners argue about storage
fees because the date each vehicle came in isn't recorded consistently.

## General objective

To develop an impound record that computes fees from the days a vehicle was held.

## Core modules (deliver all of them)

- Login for each role (Impound officer, Cashier), with pages and API checks per role
- Impounded vehicles (plate and date in): full CRUD
- Violations: full CRUD
- Releases: full CRUD
- Key feature: storage fee computed from the days held at a daily rate, added to the violation fines, and shown before release
- Search or filter on the main list, with pagination once records pass 20

**Main CRUD resources (minimum):** Impounded vehicles, Violations, Releases  
**Key feature beyond CRUD:** Storage fee computed from the days held at a daily rate, added to the violation fines, and shown before release

## Who can do what

Impound officers record vehicles coming in. Only the cashier records payment, and a vehicle can be released only after
payment is recorded.

---

## Requirements for every IT304 system

| Area | Requirement |
| --- | --- |
| Stack | React (Vite) frontend + PHP API in `api/` + MySQL in `database.sql`, on the IT304 template |
| Login and roles | Login with hashed passwords; every PHP endpoint checks the user's role on the server |
| CRUD | Full create, read, update, delete on at least 3 resources |
| Key feature | The feature above works and is enforced in PHP, not only in React |
| Security | Prepared statements only (`?` placeholders), no passwords in the code |
| Data | `database.sql` creates all tables and sample data, and can be imported twice. Your live site is public: sample data only |
| Design | Works on a phone and a laptop |
| Workflow | Work on `dev`; every release goes through a pull request to `main` |

## How to build it: **P**roblems **R**equire **D**ata, **A**PIs, **F**rontends, **T**ests

| Step | Do this | By |
| --- | --- | --- |
| 1. Problem | List the pain points above and what your system must guarantee | Nov 11 |
| 2. Requirements | Write your roles, resources and rules (who can do what) in your README | Nov 11 |
| 3. Database | `database.sql`: one table per resource, foreign keys, sample data | Nov 18 |
| 4. API | `api/*.php`: login, roles, CRUD, the key feature | Nov 25 |
| 5. Frontend | React pages, one per task, phone-friendly | Nov 25 |
| 6. Test and deploy | Try to break each rule, build, push to `dev`, open a pull request | Dec 4 |

## How you'll be graded (100 points)

Graded on your **live site**, released from `main`, against this file. Full rubric: ask your instructor for the IT304 Final Project Rubric.

| Criterion | Points |
| --- | --- |
| Core modules: every module above works | 25 |
| Key feature: works and is enforced in PHP | 20 |
| Login and roles: hashed passwords, roles checked in PHP | 15 |
| Database: `database.sql` with tables, foreign keys, sample data | 10 |
| Security: prepared statements, no secrets in the code | 10 |
| Design: usable on a phone and a laptop | 10 |
| Workflow: steady commits, pull request by Dec 4 | 10 |

AI tools are allowed, but you must be able to explain any part of your code during the demo.
