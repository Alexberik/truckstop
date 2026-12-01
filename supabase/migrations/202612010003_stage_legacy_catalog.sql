-- Truck Stop legacy catalog staging import
-- Generated from data/catalog.json. Safe to re-run: existing legacy IDs are not overwritten.
-- All imported products start as drafts and remain hidden from the public storefront.
-- Existing storefront stock labels are not converted into warehouse quantities.
-- Product translations, verified compatibility, images, and cost prices are not invented.

insert into public.products (
  sku, legacy_catalog_id, status, default_currency,
  default_markup_percent, sale_price, sale_currency,
  voltage, public_visible
)
values
  ('19_multivarka', '19_multivarka', 'draft', 'GEL', 100.000, 150.00, 'GEL', '24V', false),
  ('27_chainik500', '27_chainik500', 'draft', 'GEL', 100.000, 150.00, 'GEL', '24V', false),
  ('26_chainik12', '26_chainik12', 'draft', 'GEL', 100.000, 150.00, 'GEL', '24V', false),
  ('34_pneumatic_blow_gun', '34_pneumatic_blow_gun', 'draft', 'GEL', 100.000, 75.58, 'GEL', null, false),
  ('07_derzhatel', '07_derzhatel', 'draft', 'GEL', 100.000, null, 'GEL', null, false),
  ('08_derzhatel2', '08_derzhatel2', 'draft', 'GEL', 100.000, 22.00, 'GEL', null, false),
  ('15_klipsy', '15_klipsy', 'draft', 'GEL', 100.000, 10.00, 'GEL', null, false),
  ('12_zaryadka', '12_zaryadka', 'draft', 'GEL', 100.000, 35.00, 'GEL', '12/24V', false),
  ('29_charger', '29_charger', 'draft', 'GEL', 100.000, null, 'GEL', '12/24V', false),
  ('13_kabel', '13_kabel', 'draft', 'GEL', 100.000, 11.00, 'GEL', null, false),
  ('05_gabarity', '05_gabarity', 'draft', 'GEL', 100.000, 17.00, 'GEL', null, false),
  ('20_podsvetka', '20_podsvetka', 'draft', 'GEL', 100.000, 22.00, 'GEL', null, false),
  ('25_fonar', '25_fonar', 'draft', 'GEL', 100.000, 17.00, 'GEL', null, false),
  ('24_termokruzhka', '24_termokruzhka', 'draft', 'GEL', 100.000, 42.00, 'GEL', null, false),
  ('23_termo610', '23_termo610', 'draft', 'GEL', 100.000, null, 'GEL', null, false),
  ('14_kanistra', '14_kanistra', 'draft', 'GEL', 100.000, 15.00, 'GEL', null, false),
  ('31_schetka', '31_schetka', 'draft', 'GEL', 100.000, 16.00, 'GEL', null, false),
  ('21_pylesos', '21_pylesos', 'draft', 'GEL', 100.000, 100.00, 'GEL', null, false),
  ('03_aromatizator', '03_aromatizator', 'draft', 'GEL', 100.000, 16.00, 'GEL', null, false),
  ('01_cup_450ml', '01_cup_450ml', 'draft', 'GEL', 100.000, 76.00, 'GEL', null, false),
  ('32_zhilet', '32_zhilet', 'draft', 'GEL', 100.000, null, 'GEL', null, false),
  ('33_perchatki', '33_perchatki', 'draft', 'GEL', 100.000, null, 'GEL', null, false),
  ('32_daf106_floor_mats', '32_daf106_floor_mats', 'draft', 'GEL', 100.000, 300.00, 'GEL', null, false),
  ('42_man_floor_mats', '42_man_floor_mats', 'draft', 'GEL', 100.000, 300.00, 'GEL', null, false),
  ('43_actros_floor_mats', '43_actros_floor_mats', 'draft', 'GEL', 100.000, 300.00, 'GEL', null, false),
  ('37_marker_lights_dual_color', '37_marker_lights_dual_color', 'draft', 'GEL', 100.000, 10.00, 'GEL', null, false),
  ('38_phone_holder_model03', '38_phone_holder_model03', 'draft', 'GEL', 100.000, 30.00, 'GEL', null, false),
  ('39_wireless_vacuum_usb_c', '39_wireless_vacuum_usb_c', 'draft', 'GEL', 100.000, 90.00, 'GEL', 'USB-C', false),
  ('40_usb_charger_voltage_display', '40_usb_charger_voltage_display', 'draft', 'GEL', 100.000, null, 'GEL', '12/24V', false),
  ('41_compact_dual_usb_charger', '41_compact_dual_usb_charger', 'draft', 'GEL', 100.000, null, 'GEL', '12/24V', false),
  ('16_kovrik', '16_kovrik', 'draft', 'GEL', 100.000, 300.00, 'GEL', null, false)
on conflict (legacy_catalog_id) do nothing;

-- Review imported records in the owner dashboard before activating or publishing.
