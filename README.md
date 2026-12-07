## My system: ImpoundTanaw: Impound Lot Records

**Developer:** Jon Maurice Sernande (BSIT-3C)

### The problem
The municipal impound lot keeps seized motorcycles and tricycles for traffic violations, but manual tracking leads to inconsistent entry dates. Because of this, owners frequently argue and dispute storage fees when claiming their vehicles. This system will automate record-keeping, consistently track dates, and accurately compute storage fees based on the exact holding period to ensure transparent transactions.

### Roles
| Role | What they can do |
| --- | --- |
| Impound officer | Record incoming seized vehicles, manage violations, and handle vehicle details/CRUD. |
| Cashier | Record payment of violation fines and storage fees to authorize vehicle releases. |

### Resources (my database tables)
| Resource | Fields |
| --- | --- |
| Impounded vehicles | id, plate_number, vehicle_type, date_in, status, created_at |
| Violations | id, vehicle_id, violation_name, fine_amount, date_recorded |
| Releases | id, vehicle_id, cashier_id, total_paid, release_date |

### Key feature
The system automatically computes storage fees based on the number of days a vehicle is held at a daily rate, adds it to the violation fines, and displays the total balance before a release can be processed. This logic is strictly enforced and verified on the PHP backend to prevent tampering on the client-side.

The web dashboard checks for backend record changes every 15 seconds while it is open and refreshes immediately when returning to the tab. Changes made in the dashboard itself continue to appear immediately after saving.

### Rules (who can do what)
- Only Impound officers are allowed to record incoming vehicles and manage vehicle logs.
- Only Cashiers can record payments and process clearances.
- A vehicle can only be officially released after payment has been verified and recorded by the Cashier.