/*
  # Add Billing Cycle Day to Families

  1. Changes
    - Add `billing_cycle_day` column to `families` table
      - Stores the day of month for card closing (fechamento cartão)
      - Default value: 1 (first day of month)
      - Valid range: 1-28 to avoid month-end issues
  
  2. Purpose
    - Allows admin to set custom billing cycle day
    - Home and Reports will filter expenses based on this cycle
    - Example: If day is 24, show expenses from previous month's 24th to current month's 24th
*/

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'families' AND column_name = 'billing_cycle_day'
  ) THEN
    ALTER TABLE families ADD COLUMN billing_cycle_day INTEGER DEFAULT 1 CHECK (billing_cycle_day >= 1 AND billing_cycle_day <= 28);
  END IF;
END $$;