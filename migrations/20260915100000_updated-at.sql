-- Keeps updated_at current. In its own schema, which the Data API doesn't serve.
CREATE SCHEMA IF NOT EXISTS system;

CREATE OR REPLACE FUNCTION system.update_updated_at() RETURNS trigger
  LANGUAGE plpgsql SET search_path = '' AS
$$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
