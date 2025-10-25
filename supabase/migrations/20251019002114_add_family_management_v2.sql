/*
  # Add Family Management System

  1. New Tables
    - `families`
      - `id` (uuid, primary key)
      - `name` (text) - Family name
      - `invite_code` (text, unique) - Unique invite code for family members to join
      - `admin_id` (uuid, references profiles) - The admin who created the family
      - `created_at` (timestamptz)

  2. Changes to Existing Tables
    - `profiles`
      - Add `family_id` (uuid, references families)
      - Add `is_admin` (boolean) - Whether user is a family admin
      - Add `account_type` (text) - 'admin' or 'family_member'
    - `categories`
      - Add `family_id` (uuid, references families)

  3. Security
    - Enable RLS on families table
    - Add policies for family members to view their family
    - Update existing policies to respect family boundaries
    
  4. Notes
    - Admin users can see all expenses within their family
    - Family members can only see their own expenses
    - Categories are shared within a family
*/

-- Create families table first
CREATE TABLE IF NOT EXISTS families (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  invite_code text UNIQUE NOT NULL,
  admin_id uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE families ENABLE ROW LEVEL SECURITY;

-- Add family columns to profiles table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'family_id'
  ) THEN
    ALTER TABLE profiles ADD COLUMN family_id uuid;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'is_admin'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_admin boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'account_type'
  ) THEN
    ALTER TABLE profiles ADD COLUMN account_type text DEFAULT 'family_member';
  END IF;
END $$;

-- Now add foreign key constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'families_admin_id_fkey'
  ) THEN
    ALTER TABLE families ADD CONSTRAINT families_admin_id_fkey 
      FOREIGN KEY (admin_id) REFERENCES profiles(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_family_id_fkey'
  ) THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_family_id_fkey 
      FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Add family_id to categories table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'categories' AND column_name = 'family_id'
  ) THEN
    ALTER TABLE categories ADD COLUMN family_id uuid;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'categories_family_id_fkey'
  ) THEN
    ALTER TABLE categories ADD CONSTRAINT categories_family_id_fkey 
      FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Policies for families table
CREATE POLICY "Family members can view their family"
  ON families FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT family_id FROM profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can insert their family"
  ON families FOR INSERT
  TO authenticated
  WITH CHECK (admin_id = auth.uid());

CREATE POLICY "Admins can update their family"
  ON families FOR UPDATE
  TO authenticated
  USING (admin_id = auth.uid())
  WITH CHECK (admin_id = auth.uid());

-- Update categories policies
DROP POLICY IF EXISTS "Family members can view all categories" ON categories;
DROP POLICY IF EXISTS "Authenticated users can create categories" ON categories;
DROP POLICY IF EXISTS "Users can update categories they created" ON categories;
DROP POLICY IF EXISTS "Users can delete categories they created" ON categories;

CREATE POLICY "Family members can view family categories"
  ON categories FOR SELECT
  TO authenticated
  USING (
    family_id IN (
      SELECT family_id FROM profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Authenticated users can create family categories"
  ON categories FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid() AND
    family_id IN (
      SELECT family_id FROM profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update family categories"
  ON categories FOR UPDATE
  TO authenticated
  USING (
    family_id IN (
      SELECT family_id FROM profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    family_id IN (
      SELECT family_id FROM profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can delete family categories"
  ON categories FOR DELETE
  TO authenticated
  USING (
    family_id IN (
      SELECT family_id FROM profiles WHERE id = auth.uid()
    )
  );

-- Update expenses policies
DROP POLICY IF EXISTS "Family members can view all expenses" ON expenses;
DROP POLICY IF EXISTS "Authenticated users can create expenses" ON expenses;
DROP POLICY IF EXISTS "Users can update their own expenses" ON expenses;
DROP POLICY IF EXISTS "Users can delete their own expenses" ON expenses;

CREATE POLICY "Admins can view all family expenses"
  ON expenses FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p1
      JOIN profiles p2 ON p1.family_id = p2.family_id
      WHERE p1.id = auth.uid()
      AND p1.is_admin = true
      AND p2.id = expenses.created_by
    )
  );

CREATE POLICY "Family members can view own expenses"
  ON expenses FOR SELECT
  TO authenticated
  USING (created_by = auth.uid());

CREATE POLICY "Family members can create expenses"
  ON expenses FOR INSERT
  TO authenticated
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can update own expenses"
  ON expenses FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can delete own expenses"
  ON expenses FOR DELETE
  TO authenticated
  USING (created_by = auth.uid());

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_profiles_family_id ON profiles(family_id);
CREATE INDEX IF NOT EXISTS idx_categories_family_id ON categories(family_id);

-- Function to generate unique invite code
CREATE OR REPLACE FUNCTION generate_invite_code()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  new_code text;
  code_exists boolean;
BEGIN
  LOOP
    new_code := upper(substring(md5(random()::text) from 1 for 8));
    SELECT EXISTS(SELECT 1 FROM families WHERE invite_code = new_code) INTO code_exists;
    EXIT WHEN NOT code_exists;
  END LOOP;
  RETURN new_code;
END;
$$;