-- ============================================================================
-- SET TEST PASSWORDS FOR USER ACCOUNTS
-- Migration: 034_set_test_passwords.sql
-- Description: Sets known passwords for test user accounts
-- Password: Test@123 (bcrypt hash)
-- ============================================================================

-- Update password for Biju Thomas (can open/close store)
UPDATE users 
SET password_hash = '$2b$10$5NPKxFdddgI290nkNDlBL.0uLrO8Uzcu4ertSa9DfgurEg7gLQhNO'
WHERE email = 'biju@urbancuts.in';

-- Update password for Arun Mohan (Store Manager)
UPDATE users 
SET password_hash = '$2b$10$5NPKxFdddgI290nkNDlBL.0uLrO8Uzcu4ertSa9DfgurEg7gLQhNO'
WHERE email = 'arun.m@salonig.com';

-- Update password for Anitha Krishnan (Senior Stylist)
UPDATE users 
SET password_hash = '$2b$10$5NPKxFdddgI290nkNDlBL.0uLrO8Uzcu4ertSa9DfgurEg7gLQhNO'
WHERE email = 'anitha@salonig.com';

-- Update all other test users with the same password
UPDATE users 
SET password_hash = '$2b$10$5NPKxFdddgI290nkNDlBL.0uLrO8Uzcu4ertSa9DfgurEg7gLQhNO'
WHERE email IN (
    'suresh@salonig.com',
    'fathima@salonig.com',
    'ramesh@salonig.com',
    'lakshmi@salonig.com',
    'priya.n@salonig.com',
    'raghu@salonig.com',
    'divya@salonig.com',
    'meera@urbancuts.in'
);
