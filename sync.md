# Sync / Handoff Notes

## [2025-02-23] Resolved: products.image_url column

**Fixed:** Migration `alter_product_image_url_to_text.sql` applied. `products.image_url` is now `TEXT` to support data URLs from camera/file uploads.
