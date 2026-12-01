-- Truck Stop legacy catalog staging import
-- Generated from data/catalog.json. Safe to re-run: existing legacy IDs are not overwritten.
-- All imported products start as drafts and remain hidden from the public storefront.
-- Product names/translations, verified compatibility, images, and cost prices are deliberately not invented.

insert into public.products (
  sku, legacy_catalog_id, status, default_currency,
  default_markup_percent, sale_price, sale_currency,
  voltage, public_visible
)
values
('19_multivarka', '19_multivarka', 150.00, '24V'),
('27_chainik500', '27_chainik500', 150.00, '24V'),
('26_chainik12', '26_chainik12', 150.00, '24V'),
('34_pneumatic_blow_gun', '34_pneumatic_blow_gun', 75.58, null),
('07_derzhatel', '07_derzhatel', null, null),
('08_derzhatel2', '08_derzhatel2', 22.00, null),
('15_klipsy', '15_klipsy', 10.00, null),
('12_zaryadka', '12_zaryadka', 35.00, '12/24V'),
('29_charger', '29_charger', null, '12/24V'),
('13_kabel', '13_kabel', 11.00, null),
('05_gabarity', '05_gabarity', 17.00, null),
('20_podsvetka', '20_podsvetka', 22.00, null),
('25_fonar', '25_fonar', 17.00, null),
('24_termokruzhka', '24_termokruzhka', 42.00, null),
('23_termo610', '23_termo610', null, null),
('14_kanistra', '14_kanistra', 15.00, null),
('31_schetka', '31_schetka', 16.00, null),
('21_pylesos', '21_pylesos', 100.00, null),
('03_aromatizator', '03_aromatizator', 16.00, null),
('01_cup_450ml', '01_cup_450ml', 76.00, null),
('32_zhilet', '32_zhilet', null, null),
('33_perchatki', '33_perchatki', null, null),
('32_daf106_floor_mats', '32_daf106_floor_mats', 300.00, null),
('42_man_floor_mats', '42_man_floor_mats', 300.00, null),
('43_actros_floor_mats', '43_actros_floor_mats', 300.00, null),
('37_marker_lights_dual_color', '37_marker_lights_dual_color', 10.00, null),
('38_phone_holder_model03', '38_phone_holder_model03', 30.00, null),
('39_wireless_vacuum_usb_c', '39_wireless_vacuum_usb_c', 90.00, 'USB-C'),
('40_usb_charger_voltage_display', '40_usb_charger_voltage_display', null, '12/24V'),
('41_compact_dual_usb_charger', '41_compact_dual_usb_charger', null, '12/24V'),
('16_kovrik', '16_kovrik', 300.00, null)
on conflict (legacy_catalog_id) do nothing;

-- Review imported records in the owner dashboard before activating or publishing.
