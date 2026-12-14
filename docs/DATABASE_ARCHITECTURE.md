# PinkRide Goa — Database Architecture & Relationships

PinkRide Goa uses **MongoDB** with **Mongoose ODM** and `2dsphere` geospatial indexes for real-time nearby driver matching across Goa.

## Entity Relationship Diagram

```mermaid
erDiagram
    Users ||--o| CustomerProfiles : "has customer profile"
    Users ||--o| DriverProfiles : "has driver profile"
    Users ||--o| Vehicles : "owns auto-rickshaw"
    Users ||--o{ DriverDocuments : "submits KYC docs"
    Users ||--o| DriverLocations : "2dsphere live GPS"
    Users ||--o{ Rides : "books or drives"
    Users ||--o{ Notifications : "receives"
    Users ||--o{ EmergencyContacts : "configures"
    Users ||--o{ SOSReports : "triggers"
    Users ||--o{ SupportTickets : "opens"
    Users ||--o{ SavedLocations : "saves places"
    Users ||--o{ ScheduledRides : "schedules"
    Users ||--o{ Payouts : "requests"
    Users ||--o{ AuditLogs : "actor"

    Rides ||--o{ RideRequests : "dispatches to nearby drivers"
    Rides ||--o{ RideStatusHistory : "logs transitions"
    Rides ||--o| Payments : "paid via"
    Rides ||--o{ Ratings : "rated by"
    Rides ||--o{ DriverEarnings : "settles"
    FareSettings ||--o{ Rides : "rate version"
    ServiceAreas ||--o{ FareSettings : "area override"
    PromoCodes ||--o{ Rides : "discount applied"
```

## Collections Overview (23 Collections)

1. **Users** — Core authentication identity (`fullName`, `email`, `mobile`, `passwordHash`, `role`, `accountStatus`, `refreshTokenHash`, OTP/reset fields).
2. **CustomerProfiles** — Customer-specific preferences and default emergency contact metadata.
3. **DriverProfiles** — Verification status (`PENDING_VERIFICATION`, `APPROVED`, `REJECTED`, `SUSPENDED`), online/availability flags, residential address, licence details, ratings, and payout UPI/bank details.
4. **Vehicles** — Auto-rickshaw registration number, model, permit, and insurance numbers/expiry dates.
5. **DriverDocuments** — Secure references to uploaded driving licence, vehicle RC, permit, insurance, and photos with verification status and expiry tracking.
6. **DriverLocations** — GeoJSON `Point` coordinates with `2dsphere` index and `lastUpdatedAt` timestamp for 3 km → 5 km → 10 km geospatial matching.
7. **Rides** — Full ride record with unique `rideCode`, pickup/destination coordinates, `status`, fare breakdown, `otpHash` for ride-start verification, `shareToken` for expiring trip sharing, and lifecycle timestamps.
8. **RideRequests** — Tracks individual dispatch offers sent to nearby drivers with expiration windows and response status.
9. **RideStatusHistory** — Immutable timeline of every ride status transition and actor.
10. **Payments** — Payment orders, transaction IDs, method (`CASH`, `UPI`, `ONLINE`), status (`PENDING`, `PAID`, `FAILED`, `REFUNDED`), and gateway metadata.
11. **FareSettings** — Configurable global and service-area-specific fare rates (`baseFare`, `perKmRate`, `perMinRate`, `minimumFare`, `platformCommissionPercent`, `version`).
12. **Ratings** — Bidirectional ratings and reviews between customers and drivers.
13. **Notifications** — In-app notification history with `isRead` status and metadata.
14. **EmergencyContacts** — Trusted contacts configured by customers/drivers for SOS.
15. **SOSReports** — Emergency SOS alerts with GPS coordinates, optional ride reference, and admin resolution notes.
16. **SupportTickets** — Customer and driver support/complaint tickets with admin resolution status.
17. **PromoCodes** — Discount codes (`FLAT` or `PERCENT`) with usage limits and active flags.
18. **ServiceAreas** — Configurable Goa hubs (Panaji, Mapusa, Margao, Vasco da Gama, Porvorim, Moira, Calangute, Candolim, Bicholim, Ponda, Pernem) with center coordinates and radius.
19. **DriverEarnings** — Per-ride gross fare, platform commission, and net driver earnings ledger.
20. **Payouts** — Driver withdrawal/payout requests and admin settlement status.
21. **AuditLogs** — Security and operational audit trail for admin approvals, rejections, suspensions, fare updates, and ride interventions.
22. **ScheduledRides** — Advance ride bookings with scheduled timestamp and status.
23. **SavedLocations** — Customer Home, Work, and Favourite Goa locations.
