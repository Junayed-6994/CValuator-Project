----Initial schema by junu(bhalo chele)
CREATE TABLE contact (
  contact_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  location VARCHAR(255),
  email VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
 
CREATE TABLE contact_link (
  link_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contact_id INTEGER NOT NULL,
  url VARCHAR(500) NOT NULL,
  platform VARCHAR(50), -- like linkedin github eishob
  CONSTRAINT cl_contact_fk FOREIGN KEY(contact_id) REFERENCES contact(contact_id) ON DELETE CASCADE
);
 
-- Companies/Organizations
CREATE TABLE company (
  company_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  industry VARCHAR(100),
  headquarters VARCHAR(255)
);
 
-- Work experience
CREATE TABLE experience (
  experience_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contact_id INTEGER NOT NULL,
  company_id INTEGER,
  company_name VARCHAR(255) NOT NULL, -- Denormalized for flexibility
  title VARCHAR(255) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE, -- NULL indicates current position
  location VARCHAR(255),
  is_current BOOLEAN DEFAULT FALSE,
  display_order INTEGER DEFAULT 0, -- For sorting experiences
  CONSTRAINT exp_contact_fk FOREIGN KEY(contact_id) REFERENCES contact(contact_id) ON DELETE CASCADE,
  CONSTRAINT exp_company_fk FOREIGN KEY(company_id) REFERENCES company(company_id) ON DELETE SET NULL
);
 
-- Achievement bullets for each experience
CREATE TABLE experience_bullet (
  bullet_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  experience_id INTEGER NOT NULL,
  bullet_text TEXT NOT NULL,
  display_order INTEGER DEFAULT 0, -- For maintaining bullet order
  CONSTRAINT eb_experience_fk FOREIGN KEY(experience_id) REFERENCES experience(experience_id) ON DELETE CASCADE
);
 
-- Skill categories
CREATE TABLE skill_category (
  category_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE -- e.g., 'primary', 'secondary', 'tools', 'languages'
);
 
-- Skills
CREATE TABLE skill (
  skill_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contact_id INTEGER NOT NULL,
  category_id INTEGER NOT NULL,
  skill_name VARCHAR(100) NOT NULL,
  proficiency_level VARCHAR(50), -- e.g., 'Expert', 'Intermediate', 'Beginner'
  years_of_experience REAL,
  display_order INTEGER DEFAULT 0,
  CONSTRAINT sk_contact_fk FOREIGN KEY(contact_id) REFERENCES contact(contact_id) ON DELETE CASCADE,
  CONSTRAINT sk_category_fk FOREIGN KEY(category_id) REFERENCES skill_category(category_id) ON DELETE CASCADE
);
 
-- Educational institutions
CREATE TABLE institution (
  institution_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  location VARCHAR(255),
  type VARCHAR(50) -- e.g., 'University', 'College', 'Bootcamp'
);
 
-- Education records
CREATE TABLE education (
  education_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contact_id INTEGER NOT NULL,
  institution_id INTEGER,
  institute_name VARCHAR(255) NOT NULL, -- Denormalized for flexibility
  degree VARCHAR(255) NOT NULL,
  field_of_study VARCHAR(255),
  graduation_year INTEGER,
  graduation_month INTEGER CHECK (graduation_month BETWEEN 1 AND 12),
  gpa REAL,
  honors VARCHAR(255), -- e.g., 'Summa Cum Laude', 'Dean\'s List'
  display_order INTEGER DEFAULT 0,
  CONSTRAINT ed_contact_fk FOREIGN KEY(contact_id) REFERENCES contact(contact_id) ON DELETE CASCADE,
  CONSTRAINT ed_institution_fk FOREIGN KEY(institution_id) REFERENCES institution(institution_id) ON DELETE SET NULL
);
 
-- Projects
CREATE TABLE project (
  project_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contact_id INTEGER NOT NULL,
  name VARCHAR(255) NOT NULL,
  summary TEXT,
  start_date DATE,
  end_date DATE,
  github_url VARCHAR(500),
  demo_url VARCHAR(500),
  display_order INTEGER DEFAULT 0,
  CONSTRAINT proj_contact_fk FOREIGN KEY(contact_id) REFERENCES contact(contact_id) ON DELETE CASCADE
);
 
-- Technologies used in projects
CREATE TABLE project_technology (
  project_tech_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id INTEGER NOT NULL,
  technology VARCHAR(100) NOT NULL,
  CONSTRAINT pt_project_fk FOREIGN KEY(project_id) REFERENCES project(project_id) ON DELETE CASCADE
);
 
-- Certifications (optional addition)
CREATE TABLE certification (
  certification_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contact_id INTEGER NOT NULL,
  name VARCHAR(255) NOT NULL,
  issuing_organization VARCHAR(255),
  issue_date DATE,
  expiry_date DATE,
  credential_id VARCHAR(100),
  credential_url VARCHAR(500),
  CONSTRAINT cert_contact_fk FOREIGN KEY(contact_id) REFERENCES contact(contact_id) ON DELETE CASCADE
);
 
-- Awards/Achievements (optional addition)
CREATE TABLE achievement (
  achievement_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contact_id INTEGER NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  date_received DATE,
  issuing_organization VARCHAR(255),
  CONSTRAINT ach_contact_fk FOREIGN KEY(contact_id) REFERENCES contact(contact_id) ON DELETE CASCADE
);
 
-- Languages spoken (optional addition)
CREATE TABLE language_proficiency (
  language_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contact_id INTEGER NOT NULL,
  language_name VARCHAR(100) NOT NULL,
  proficiency_level VARCHAR(50), -- e.g., 'Native', 'Fluent', 'Intermediate', 'Basic'
  CONSTRAINT lp_contact_fk FOREIGN KEY(contact_id) REFERENCES contact(contact_id) ON DELETE CASCADE
);



---- Pore job rakhar jonno aro jinis add korsi
-- Parent job posting
CREATE TABLE IF NOT EXISTS job (
  job_id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id        INTEGER,
  company_name      VARCHAR(255),
  title             VARCHAR(255) NOT NULL,
  department        VARCHAR(100),
  employment_type   VARCHAR(50),
  location          VARCHAR(255),
  summary           TEXT,
  compensation      TEXT,
  application_instructions TEXT NOT NULL,
  equal_opportunity_statement TEXT,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Responsibilities (ordered)
CREATE TABLE IF NOT EXISTS job_responsibility (
  resp_id        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id         INTEGER NOT NULL REFERENCES job(job_id) ON DELETE CASCADE,
  body           TEXT NOT NULL,
  display_order  INTEGER DEFAULT 0
);

-- Requirements / Qualifications (ordered + typed)
-- kind is one of: must_have | nice_to_have | min_qualification | preferred_qualification
CREATE TABLE IF NOT EXISTS job_requirement (
  req_id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id         INTEGER NOT NULL REFERENCES job(job_id) ON DELETE CASCADE,
  kind           VARCHAR(32) NOT NULL,
  body           TEXT NOT NULL,
  display_order  INTEGER DEFAULT 0,
  CONSTRAINT job_req_kind_chk CHECK (kind IN ('must_have','nice_to_have','min_qualification','preferred_qualification'))
);

-- Benefits (ordered)
CREATE TABLE IF NOT EXISTS job_benefit (
  benefit_id     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id         INTEGER NOT NULL REFERENCES job(job_id) ON DELETE CASCADE,
  body           TEXT NOT NULL,
  display_order  INTEGER DEFAULT 0
);

