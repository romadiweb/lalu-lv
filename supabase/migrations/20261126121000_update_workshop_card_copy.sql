update public.workshop_feature_cards as card
set title = copy.new_title,
    text = copy.new_text,
    updated_at = now()
from (values
  ('Bez pieredzes', 'Bez priekšzināšanām', 'Iepriekšēja pieredze nav nepieciešama. Piemērotas ikvienam – arī tad, ja to darīsi pirmo reizi.'),
  ('Materiāli iekļauti', 'Materiāli iekļauti', 'Viss nepieciešamais – darba vieta, instrumenti, materiāli, iepriekš tiek sagatavoti un iekļauti cenā.'),
  ('Grupām piemērots', 'Grupām piemērots', 'Lielām un mazām grupām, kolektīviem, uzņēmumu pasākumiem, ģimenēm, kolēģiem, privātām svinībām.')
) as copy(old_title, new_title, new_text)
where card.title = copy.old_title
  and card.status = 'published'
  and (card.title, card.text) is distinct from (copy.new_title, copy.new_text);
