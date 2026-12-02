-- Link existing optimized product photos from the public storefront repository.
-- Only exact filename/legacy_catalog_id matches are imported; no image is guessed.
with image_map(legacy_catalog_id, image_url) as (
values
  ('19_multivarka', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/19_multivarka.webp'),
  ('27_chainik500', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/27_chainik500.webp'),
  ('26_chainik12', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/26_chainik12.webp'),
  ('34_pneumatic_blow_gun', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/34_pneumatic_blow_gun.webp'),
  ('07_derzhatel', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/07_derzhatel.webp'),
  ('08_derzhatel2', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/08_derzhatel2.webp'),
  ('15_klipsy', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/15_klipsy.webp'),
  ('12_zaryadka', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/12_zaryadka.webp'),
  ('29_charger', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/29_charger.webp'),
  ('13_kabel', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/13_kabel.webp'),
  ('05_gabarity', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/05_gabarity.webp'),
  ('20_podsvetka', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/20_podsvetka.webp'),
  ('25_fonar', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/25_fonar.webp'),
  ('24_termokruzhka', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/24_termokruzhka.webp'),
  ('23_termo610', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/23_termo610.webp'),
  ('14_kanistra', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/14_kanistra.webp'),
  ('31_schetka', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/31_schetka.webp'),
  ('21_pylesos', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/21_pylesos.webp'),
  ('03_aromatizator', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/03_aromatizator.webp'),
  ('01_cup_450ml', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/01_cup_450ml.webp'),
  ('32_daf106_floor_mats', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/32_daf106_floor_mats.webp'),
  ('16_kovrik', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/16_kovrik.webp'),
  ('42_man_floor_mats', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/42_man_floor_mats.webp'),
  ('43_actros_floor_mats', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/43_actros_floor_mats.webp'),
  ('37_marker_lights_dual_color', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/37_marker_lights_dual_color.webp'),
  ('38_phone_holder_model03', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/38_phone_holder_model03.webp'),
  ('39_wireless_vacuum_usb_c', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/39_wireless_vacuum_usb_c.webp'),
  ('41_compact_dual_usb_charger', 'https://raw.githubusercontent.com/Alexberik/truckstop/main/truckstop-images/products/clean/41_compact_dual_usb_charger.webp')
)
insert into public.product_images(product_id, storage_path, alt_text, sort_order, is_primary)
select p.id, image_map.image_url, p.sku, 0, true
from image_map
join public.products p on p.legacy_catalog_id = image_map.legacy_catalog_id
where not exists (
  select 1 from public.product_images existing
  where existing.product_id = p.id and existing.storage_path = image_map.image_url
);
