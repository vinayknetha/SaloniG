# 🖥️ Customer Kiosk & Online Booking Guide

## For Store Setup & Customer Self-Service

---

# Part 1: Setting Up Kiosk Mode (For Owners/Managers)

## What is Kiosk Mode?

Kiosk Mode transforms a tablet or computer into a customer self-service station where customers can:
- Register their visit
- Check in for appointments
- Join the walk-in queue

## Accessing Kiosk Mode

### From Login Screen
1. On the login page, find **"Kiosk Mode"** button
2. Click to enter kiosk mode
3. App transforms to customer-facing interface

### Exiting Kiosk Mode
1. Find the **"Exit Kiosk Mode"** button (usually top-right)
2. You'll return to the login screen

## Kiosk Requirements

### Hardware
- Tablet (recommended) or desktop computer
- Internet connection
- Secure mounting (for tablets)

### Software
- Modern web browser (Chrome recommended)
- Auto-lock disabled during business hours
- Screen stays on setting enabled

### Placement
- Near entrance
- Visible but not blocking traffic
- Accessible to all customers

---

## Kiosk Features

### Theme Toggle
- Click **lightbulb icon** to switch light/dark mode
- Matches your store's ambiance
- Dark mode reduces eye strain

### Store Hours Display
- Shows current store status (Open/Closed)
- Displays today's hours
- Prevents registration when closed

### Store Closed Behavior
When store is closed:
- Registration is disabled
- Message: "Store is currently closed. Please try again during business hours."
- Only viewing information is available

---

## Customer Flow via Kiosk

### New Customer Registration

1. **Customer approaches kiosk**
2. **Enters phone number**
3. **System checks:**
   - Is store open? (If no → shows closed message)
   - Is customer in system? (If yes → welcome back!)
4. **Enters name** (if new)
5. **Selects services** (optional)
6. **Joins queue**
7. **Receives queue position**

### Existing Customer Check-In

1. **Customer enters phone number**
2. **System finds their profile**
3. **Shows "Welcome back, [Name]!"**
4. **Selects services**
5. **Joins queue**

### Appointment Check-In

1. **Customer enters phone number**
2. **System finds appointment**
3. **Shows appointment details**
4. **Click "Check In"**
5. **Status updates to "Checked In"**

---

## Kiosk Configuration Tips

### Security
- Use kiosk mode on dedicated device
- Don't leave logged-in sessions accessible
- Position screen away from sensitive areas

### Customization
- Set appropriate theme for your store
- Ensure store hours are accurate
- Keep services catalog updated

---

# Part 2: Online Booking Portal (For Customers)

## Accessing Online Booking

### From Public Landing Page
1. Customer visits your store's public URL
2. Sees store information
3. Clicks **"Book Now"**

### Direct Booking Link
- Share: `[your-url]/book/[store-id]`
- Add to Google Business Profile
- Include in social media

---

## Public Landing Page

### What Customers See

**Store Information:**
- Store name and logo
- Address
- Phone number
- Business hours
- Services offered

**Staff Display (if enabled):**
- Available stylists/barbers
- Their photos
- Specialties

**Quick Actions:**
- Book Appointment
- Check In (if at store)
- View Services

### Store Hours Display
```
┌─────────────────────────────────┐
│  📍 Your Salon Name              │
│  123 Main Street                 │
│  📞 (555) 123-4567               │
│                                  │
│  Today: 9:00 AM - 8:00 PM        │
│  ✅ Open Now                      │
│                                  │
│  [Book Appointment] [Check In]   │
└─────────────────────────────────┘
```

---

## Online Booking Flow

### Step 1: Select Store
- If multiple locations, customer chooses store
- Shows all available stores with hours

### Step 2: Select Services
- Browse by category
- See prices and duration
- Add to booking cart
- Total time and price calculated

### Step 3: Select Date & Time
- Calendar shows available days
- Time slots based on:
  - Store hours
  - Staff availability
  - Service duration
- Select preferred slot

### Step 4: Select Staff (Optional)
- See available staff for chosen time
- View staff photos and specialties
- Choose preferred stylist
- Or select "No Preference"

### Step 5: Enter Customer Info
- Phone number (required)
- Name
- Email (optional, for confirmation)
- Special requests/notes

### Step 6: Confirm Booking
- Review all details
- See cancellation policy
- Click **"Confirm Booking"**
- Receive confirmation

---

## Booking Confirmation

### Customer Receives:
- Confirmation screen with details
- SMS confirmation (if enabled)
- Email confirmation (if provided)

### Confirmation Details:
```
┌─────────────────────────────────────┐
│  ✅ Booking Confirmed!               │
│                                      │
│  📅 January 15, 2026                 │
│  ⏰ 2:00 PM                          │
│  💇 Haircut + Beard Trim             │
│  👤 Stylist: John                    │
│  💰 Total: ₹500                      │
│                                      │
│  Confirmation #: ABC123              │
│                                      │
│  [Add to Calendar]                   │
└─────────────────────────────────────┘
```

---

## Customer Appointment Management

### Viewing Appointments
- Customer can check status using phone number
- See upcoming and past appointments

### Cancelling Appointments
1. Enter phone number
2. Find the appointment
3. Click **"Cancel"**
4. Confirm cancellation
5. Slot becomes available again

### Rescheduling
1. Cancel current appointment
2. Book new appointment
3. (Or contact store directly)

---

## Walk-In vs Appointment

| Feature | Walk-In (Kiosk) | Appointment (Online) |
|---------|-----------------|----------------------|
| Advance booking | No | Yes |
| Choose specific time | No | Yes |
| Staff preference | Maybe | Yes |
| Wait in queue | Yes | Minimal |
| Best for | Immediate need | Planned visits |

---

# Part 3: Managing Online Bookings (For Staff)

## Viewing Online Bookings

### Appointments Dashboard
1. Menu → Appointments
2. See all bookings including online
3. Online bookings marked with 🌐 icon

### Booking Sources
- **Walk-In** - Registered at store
- **Kiosk** - Self-service kiosk
- **Online** - Website booking
- **Phone** - Staff entered from call

---

## Handling Online Appointments

### When Customer Arrives

1. Customer announces they have appointment
2. Find in dashboard (search by phone or name)
3. Click **"Check In"**
4. Customer joins queue (priority for appointment time)
5. Assign to booked staff (or available staff)

### No-Show Handling

1. Wait 15 minutes past appointment
2. Mark as **"No-Show"**
3. System records for analytics
4. Slot becomes available

### Late Arrivals

1. Customer arrives late
2. Check remaining schedule
3. Either:
   - Accommodate if time available
   - Offer to wait
   - Reschedule to next available

---

## Appointment Notifications

### Staff Notifications (if enabled)
- New booking alert
- Upcoming appointment reminder
- Cancellation notice

### Customer Notifications (if enabled)
- Booking confirmation
- Reminder (24h and 1h before)
- Your turn is coming soon
- Ready for service

---

# Part 4: Best Practices

## For Kiosk Operations

### DO:
- ✅ Keep kiosk clean and visible
- ✅ Ensure stable internet
- ✅ Help customers who struggle
- ✅ Monitor queue regularly
- ✅ Keep service catalog updated

### DON'T:
- ❌ Leave kiosk unattended in unsecured area
- ❌ Allow kiosk access when store closed
- ❌ Ignore customers at kiosk
- ❌ Let queue back up excessively

## For Online Booking

### DO:
- ✅ Keep availability accurate
- ✅ Respond to online bookings promptly
- ✅ Honor appointment times
- ✅ Follow up on no-shows
- ✅ Encourage online booking

### DON'T:
- ❌ Overbook time slots
- ❌ Cancel appointments without notice
- ❌ Ignore online customer requests
- ❌ Have outdated service/price info

---

## Troubleshooting

### Kiosk Not Working
1. Check internet connection
2. Refresh the page
3. Clear browser cache
4. Restart device if needed
5. Contact support

### Customer Can't Complete Booking
1. Check store hours are set
2. Verify services are available
3. Check staff scheduling
4. Try manual booking assist

### Double Bookings
1. Review appointment dashboard
2. Contact customers to resolve
3. Adjust as needed
4. Review availability settings

---

*Kiosk & Online Booking Guide v1.0*
