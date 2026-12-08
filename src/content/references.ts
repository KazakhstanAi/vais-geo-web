/**
 * References verified in central-asia-geoai/docs/BIBLIOGRAPHY.md (checked 2026-12-07).
 * Only bibliographic records are reproduced here; no quantitative claims are taken from them.
 */
export interface Reference {
  citation: string;
  doi: string;
  relevance: { en: string; ru: string };
}

export const REFERENCES: Reference[] = [
  {
    citation:
      "Grebby, S., Sowter, A., Gluyas, J., Toll, D., Gee, D., Athab, A. & Girindran, R. (2021). Advanced analysis of satellite data reveals ground deformation precursors to the Brumadinho Tailings Dam collapse. Communications Earth & Environment 2, 2.",
    doi: "10.1038/s43247-020-00079-2",
    relevance: {
      en: "Retrospective ISBAS deformation interpretation at a failed tailings dam.",
      ru: "Ретроспективный анализ деформаций ISBAS на разрушившейся дамбе хвостохранилища.",
    },
  },
  {
    citation:
      "Rana, N. M., Delaney, K. B., Evans, S. G., et al. (2024). Application of Sentinel-1 InSAR to monitor tailings dams and predict geotechnical instability: practical considerations based on case study insights. Bulletin of Engineering Geology and the Environment 83, 204.",
    doi: "10.1007/s10064-024-03680-3",
    relevance: {
      en: "Engineering monitoring context and practical limits of Sentinel-1 InSAR.",
      ru: "Инженерный контекст и практические ограничения Sentinel-1 InSAR.",
    },
  },
  {
    citation: "Liu, F. T., Ting, K. M. & Zhou, Z.-H. (2008). Isolation Forest. Proceedings of ICDM 2008, 413–422.",
    doi: "10.1109/ICDM.2008.17",
    relevance: {
      en: "Unsupervised isolation-based anomaly scores (method-relative, not probabilities).",
      ru: "Оценки аномальности на основе изоляции (относительные, не вероятности).",
    },
  },
  {
    citation:
      "Berardino, P., Fornaro, G., Lanari, R. & Sansosti, E. (2002). A new algorithm for surface deformation monitoring based on small baseline differential SAR interferograms. IEEE TGRS 40(11), 2375–2383.",
    doi: "10.1109/TGRS.2002.803792",
    relevance: {
      en: "Small-baseline (SBAS) time-series formulation.",
      ru: "Формулировка временных рядов малых базовых линий (SBAS).",
    },
  },
  {
    citation:
      "Ferretti, A., Prati, C. & Rocca, F. (2001). Permanent scatterers in SAR interferometry. IEEE TGRS 39(1), 8–20.",
    doi: "10.1109/36.898661",
    relevance: { en: "Persistent-scatterer time-series approach.", ru: "Подход постоянных отражателей (PS)." },
  },
  {
    citation:
      "Yunjun, Z., Fattahi, H. & Amelung, F. (2019). Small baseline InSAR time series analysis: unwrapping error correction and noise reduction. Computers & Geosciences 133, 104331.",
    doi: "10.1016/j.cageo.2019.104331",
    relevance: {
      en: "MintPy inversion, unwrapping diagnostics and corrections.",
      ru: "Инверсия MintPy, диагностика развёртки фазы и коррекции.",
    },
  },
  {
    citation:
      "Atakhanova, Z., Baigaliyeva, M. & Kairat, A. (2026). Mine tailings facilities in Kazakhstan: public databases, management practices, and extreme weather events. Sustainability 18(13), 6479.",
    doi: "10.3390/su18136479",
    relevance: {
      en: "Regional inventory and environmental context.",
      ru: "Региональный реестр и экологический контекст.",
    },
  },
];
