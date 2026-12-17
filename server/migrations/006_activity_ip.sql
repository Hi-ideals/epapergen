-- Where an action came from: the visitor's IP address and browser.
ALTER TABLE activity_logs
  ADD COLUMN ip_address VARCHAR(45) NULL AFTER details,
  ADD COLUMN user_agent VARCHAR(255) NULL AFTER ip_address;
