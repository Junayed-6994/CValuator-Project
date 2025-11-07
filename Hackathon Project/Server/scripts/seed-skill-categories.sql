INSERT INTO skill_category (name) VALUES
  ('primary'),
  ('secondary')
ON CONFLICT (name) DO NOTHING;
