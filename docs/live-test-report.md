# Live test report

**Site:** https://logistics-crm-two.vercel.app  
**Date:** 16 December 2026  
**Tested as:** visitor without a login, admin, staff and driver, with made-up data

| Checks | Passed | Failed |
|---|---|---|
| 76 | 76 | 0 |

All the main features work on the live site, from a new lead to a delivered shipment and a paid invoice.
These checks were made on the live site, in addition to the automatic Playwright tests.

## Problems found

| Level | Problem | Result |
|---|---|---|
| Low | A shipment could be picked up and delivered before its pickup date, and the app did not ask | Fixed. The app now asks "Was it really picked up today?" Checked again on the live site |
| Low | The message for a duplicate did not say which field was wrong | Fixed. It now says, for example, "This vehicle number is already used". Checked again on the live site |
| Medium | Requests take 0.6 to 0.9 seconds, because the website code runs in the USA and the database is in Ireland | Open on the test date. Solution: run the Vercel functions in Dublin |
| Setup | The company GSTIN was not filled in, so invoices with GST are refused | Open on the test date. The app refuses them correctly |

## Not tested on the live site

- Invoices with 5%, 12% or 18% GST, because the company GSTIN was empty. The automatic tests cover GST invoices.
- Changing prices, company settings and user roles.
- A real phone. A phone-size screen was used.

## All checks

Every check below passed.

### Customers

| Check | Details |
|---|---|
| Empty form is refused | Shows which fields are required |
| Wrong phone, email and GSTIN are refused | Clear message for each field |
| Create a customer |  |
| Create a customer in another state |  |
| Edit a customer |  |
| Search finds the right customer |  |
| A customer with shipments cannot be deleted | “This record is used by other records” |
| Delete a customer | Used a temporary record made for this check |

### Drivers and vehicles

| Check | Details |
|---|---|
| Create a driver |  |
| Create a vehicle | “mh 12 dm 0001” was saved as MH12DM0001 |
| The same vehicle number twice is refused |  |

### Leads

| Check | Details |
|---|---|
| Create a lead with a follow-up date |  |
| Change the lead stage | New lead → Quote sent |
| Pipeline board shows the lead |  |

### Rates and quotes

| Check | Details |
|---|---|
| Rate calculator gives the right price | 900 + 8,000 + 1,200 = ₹10,100 |
| Calculator price is carried into a new quote |  |
| Wrong dates and a missing customer are refused |  |
| Create a quote |  |
| Quote moves from draft to sent to accepted |  |
| Accepted quote becomes a shipment | Also creates the customer from the lead |
| Lead becomes Won |  |
| The same quote cannot be converted twice |  |
| A rejected quote cannot become a shipment |  |

### Shipments

| Check | Details |
|---|---|
| Assign a driver and a vehicle |  |
| Picked up: driver and vehicle become On trip | The note is saved in the history |
| A status cannot be skipped |  |
| Delivered: driver and vehicle are free again |  |
| Create a late shipment and deliver it | 4 days late |
| Cancel a shipment | It cannot be changed afterwards |
| Leave one shipment in transit | Used to check the public tracking page |

### Documents and expenses

| Check | Details |
|---|---|
| Upload a photo and open it again | File came back with the same size |
| A fake PDF is refused | “Only PDF, JPG, PNG and WebP files are allowed” |
| Add expenses and see the profit | 10,100 − 3,500 − 600 = ₹6,000 |

### Invoices

| Check | Details |
|---|---|
| Create an invoice with 0% GST | ₹8,000 |
| Invoice past its due date shows Overdue |  |
| Download the invoice PDF |  |
| Mark the invoice as paid |  |
| A shipment cannot be invoiced twice |  |
| GST invoice without your company GSTIN is refused | The app asks you to add it in Settings |

### Import, export and reports

| Check | Details |
|---|---|
| A file with a bad row is refused | Names the row: “Row 3, Phone” |
| Import 2 customers from CSV |  |
| Export 7 lists as CSV and Excel | 14 files |
| Report totals are right | Revenue ₹18,100, expenses ₹4,100, profit ₹14,000, 1 late |
| Reminders show papers that expire soon |  |
| Dashboard numbers are right |  |

### Security, phone and offline

| Check | Details |
|---|---|
| Private data needs a login | 13 API lists, the invoice PDF and the export all refuse visitors |
| Public tracking hides private data | No customer, driver, vehicle or price is shown |
| 21 pages open at phone and computer size | No errors and no sideways scrolling |
| Offline page appears without internet |  |

### Staff login

| Check | Details |
|---|---|
| Dashboard opens, without Users and Settings in the menu |  |
| All office lists and the report open |  |
| Add a customer |  |
| Edit a customer |  |
| No Delete button |  |
| Deleting is refused by the server |  |
| Changing prices is refused |  |
| No Edit link on the prices page |  |
| Changing company settings is refused |  |
| The user list is hidden |  |
| Changing a user role is refused |  |
| Driver data is refused |  |
| The Users page sends staff away |  |
| The Settings page sends staff away |  |

### Driver login

| Check | Details |
|---|---|
| Driver lands on My trips |  |
| Sees only their own trip |  |
| No prices on the page or in the data |  |
| No Cancel shipment button |  |
| Office data is refused by the server | 17 addresses tried |
| Another driver’s trip cannot be changed |  |
| Office pages send the driver back to My trips | 7 pages tried |
| Early pickup asks first, and Go back changes nothing |  |
| Confirm the early pickup |  |
| Mark as in transit |  |
| Mark as delivered |  |
| Upload proof of delivery |  |
| The page fits a phone screen |  |

## How it was tested

An AI assistant (Claude) ran the checks with a script in a real browser. The script filled in the real forms and pressed the real buttons.
Rules, totals, file downloads and forbidden actions were also checked by calling the API directly, because a hidden button is not a security rule.
