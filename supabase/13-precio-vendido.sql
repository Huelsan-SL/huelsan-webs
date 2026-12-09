-- 13 · La web pública puede mostrar el precio al que se vendió cada coche.
-- Se añade la columna `precio_vendido` al final de coches_web_v2 (solo en coches vendidos: el último precio
-- publicado, `web.precioVenta`). La columna `precio` sigue siendo nula en los vendidos, así que la web
-- actualmente publicada no cambia hasta que se publique la nueva versión.
create or replace view public.coches_web_v2 as
 SELECT 'h'::text || "left"(md5('huelsan'::text || l.id), 8) AS id,
    x.w ->> 'marca'::text AS marca,
    x.w ->> 'modelo'::text AS modelo,
    x.w ->> 'derivado'::text AS version,
    round(NULLIF(x.w ->> 'anio'::text, ''::text)::numeric)::integer AS anio,
    round(NULLIF(x.w ->> 'km'::text, ''::text)::numeric)::integer AS km,
    x.w ->> 'combustible'::text AS combustible,
    round(NULLIF(x.w ->> 'cv'::text, ''::text)::numeric)::integer AS cv,
    NULLIF(x.w ->> 'motor'::text, ''::text)::numeric AS motor,
    x.w ->> 'cambio'::text AS cambio,
    x.w ->> 'tipo'::text AS tipo,
    round(NULLIF(x.w ->> 'plazas'::text, ''::text)::numeric)::integer AS plazas,
    x.w ->> 'color'::text AS color,
    x.w ->> 'equipamiento'::text AS equipamiento,
        CASE
            WHEN l.estado = 'vendido'::text THEN 'vendido'::text
            WHEN l.estado = ANY (ARRAY['comprado'::text, 'stock'::text]) THEN 'stock'::text
            ELSE 'encargo'::text
        END AS disponibilidad,
        CASE
            WHEN l.estado = ANY (ARRAY['comprado'::text, 'stock'::text, 'vendido'::text]) THEN NULL::text
            ELSE l.subasta_fin
        END AS caduca,
        CASE
            WHEN l.estado = 'vendido'::text THEN NULL::numeric
            WHEN o.camp IS NOT NULL AND NOT o.vigente AND o.normal IS NOT NULL THEN o.normal
            ELSE NULLIF(x.w ->> 'precioVenta'::text, ''::text)::numeric
        END AS precio,
        CASE
            WHEN l.estado = 'vendido'::text THEN NULL::numeric
            WHEN o.camp IS NOT NULL AND NOT o.vigente THEN NULL::numeric
            WHEN o.camp IS NOT NULL AND o.normal > NULLIF(x.w ->> 'precioVenta'::text, ''::text)::numeric THEN o.normal
            WHEN NULLIF(x.w ->> 'precioAnterior'::text, ''::text)::numeric > NULLIF(x.w ->> 'precioVenta'::text, ''::text)::numeric THEN NULLIF(x.w ->> 'precioAnterior'::text, ''::text)::numeric
            ELSE NULL::numeric
        END AS precio_anterior,
    COALESCE(x.w -> 'fotosWeb'::text, '[]'::jsonb) AS fotos,
    NULLIF(btrim(x.w ->> 'textoVenta'::text), ''::text) AS descripcion,
    NULLIF(x.w ->> 'etiquetaDGT'::text, ''::text) AS etiqueta,
    COALESCE(NULLIF(x.w ->> 'publicadoEn'::text, ''::text)::timestamp with time zone, l.actualizado) AS actualizado,
        CASE
            WHEN l.estado = ANY (ARRAY['comprado'::text, 'stock'::text, 'vendido'::text]) THEN NULLIF(btrim(x.w ->> 'ubicacionVenta'::text), ''::text)
            ELSE NULL::text
        END AS ubicacion,
        CASE
            WHEN l.estado <> 'vendido'::text AND o.camp IS NOT NULL AND o.vigente THEN o.camp
            ELSE NULL::text
        END AS oferta,
        CASE
            WHEN l.estado <> 'vendido'::text AND o.camp IS NOT NULL AND o.vigente THEN "left"(NULLIF(btrim(x.w ->> 'ofertaEtiqueta'::text), ''::text), 40)
            ELSE NULL::text
        END AS oferta_etiqueta,
        CASE
            WHEN l.estado <> 'vendido'::text AND o.camp IS NOT NULL AND o.vigente THEN o.hasta
            ELSE NULL::date
        END AS oferta_hasta,
        CASE
            WHEN l.estado = 'vendido'::text THEN NULLIF(x.w ->> 'precioVenta'::text, ''::text)::numeric
            ELSE NULL::numeric
        END AS precio_vendido
   FROM lotes l
     CROSS JOIN LATERAL ( SELECT l.data -> 'web'::text AS w) x
     CROSS JOIN LATERAL ( SELECT NULLIF("left"(btrim(x.w ->> 'ofertaCampana'::text), 40), ''::text) AS camp,
                CASE
                    WHEN (x.w ->> 'ofertaPrecioNormal'::text) ~ '^[0-9]+(\.[0-9]+)?$'::text THEN (x.w ->> 'ofertaPrecioNormal'::text)::numeric
                    ELSE NULL::numeric
                END AS normal,
                CASE
                    WHEN (x.w ->> 'ofertaHasta'::text) ~ '^\d{4}-\d{2}-\d{2}$'::text THEN (x.w ->> 'ofertaHasta'::text)::date
                    ELSE NULL::date
                END AS hasta,
                CASE
                    WHEN (x.w ->> 'ofertaHasta'::text) ~ '^\d{4}-\d{2}-\d{2}$'::text THEN ((x.w ->> 'ofertaHasta'::text)::date) >= (now() AT TIME ZONE 'Europe/Madrid'::text)::date
                    ELSE true
                END AS vigente) o
  WHERE l.publico AND jsonb_typeof(x.w) = 'object'::text AND l.estado <> 'descartado'::text AND ((l.estado = ANY (ARRAY['comprado'::text, 'stock'::text, 'vendido'::text])) OR l.subasta_fin IS NOT NULL AND l.subasta_fin::timestamp with time zone > now());
