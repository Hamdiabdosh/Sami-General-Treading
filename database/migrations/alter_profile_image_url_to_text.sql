-- Support data URLs for profile images (longer than 500 chars)
ALTER TABLE users MODIFY COLUMN profile_image_url TEXT NULL;
