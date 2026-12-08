export type DeviceSpecGroup =
  | 'display'
  | 'performance'
  | 'memory'
  | 'camera'
  | 'battery'
  | 'network'
  | 'design'
  | 'software'
  | 'general'
  | 'other';

export interface DeviceSpecRow {
  key: string;
  group: DeviceSpecGroup;
  label: string;
  value: string;
}

export type DeviceSpecRecord = Record<string, unknown>;

const GROUP_LABELS: Record<DeviceSpecGroup, string> = {
  general: 'Informations générales',
  display: 'Écran',
  performance: 'Performances',
  memory: 'Mémoire et stockage',
  camera: 'Appareils photo',
  battery: 'Batterie et recharge',
  network: 'Réseau et connectivité',
  design: 'Conception',
  software: 'Logiciel',
  other: 'Autres caractéristiques',
};

const FIELD_LABELS: Record<string, string> = {
  brand: 'Marque',
  model: 'Modèle',
  color: 'Couleur',
  release_date: 'Date de sortie',
  launch_date: 'Date de lancement',
  size_inch: 'Taille de l’écran',
  screen_size: 'Taille de l’écran',
  display_size: 'Taille de l’écran',
  resolution: 'Résolution',
  type: 'Type',
  display_type: 'Technologie d’écran',
  screen_type: 'Technologie d’écran',
  ppi: 'Densité de pixels',
  refresh_rate: 'Fréquence de rafraîchissement',
  refresh_rate_hz: 'Fréquence de rafraîchissement',
  chipset: 'Puce / SoC',
  processor: 'Processeur',
  cpu: 'Processeur',
  gpu: 'Puce graphique',
  ram: 'RAM',
  ram_gb: 'RAM',
  storage: 'Stockage',
  storage_gb: 'Stockage',
  storage_options_gb: 'Options de stockage',
  expandable_storage: 'Stockage extensible',
  rear_camera: 'Caméra arrière',
  rear_camera_main: 'Caméra principale',
  rear_camera_specs: 'Configuration arrière',
  front_camera: 'Caméra frontale',
  video: 'Vidéo',
  battery: 'Batterie',
  battery_mah: 'Capacité de la batterie',
  battery_capacity: 'Capacité de la batterie',
  battery_health: 'Santé de la batterie',
  charging: 'Recharge',
  charging_wired: 'Recharge filaire',
  charging_wireless: 'Recharge sans fil',
  fast_charging: 'Recharge rapide',
  sim_type: 'Type de SIM',
  network: 'Réseau mobile',
  network_5g: '5G',
  connectivity: 'Connectivité',
  nfc: 'NFC',
  bluetooth: 'Bluetooth',
  wifi: 'Wi-Fi',
  infrared: 'Infrarouge',
  dimensions: 'Dimensions',
  height: 'Hauteur',
  width: 'Largeur',
  thickness: 'Épaisseur',
  weight: 'Poids',
  weight_g: 'Poids',
  material: 'Matériaux',
  water_resistance: 'Résistance à l’eau',
  protection: 'Protection',
  fingerprint: 'Lecteur d’empreintes',
  face_unlock: 'Reconnaissance faciale',
  os: 'Système d’exploitation',
  operating_system: 'Système d’exploitation',
  android_version: 'Version Android',
  warranty: 'Garantie',
  accessories: 'Accessoires inclus',
  battery_health_percent: 'Santé de la batterie',
};

const GROUP_BY_KEY: Partial<Record<string, DeviceSpecGroup>> = {
  display: 'display', screen: 'display', performance: 'performance', memory: 'memory', camera: 'camera',
  battery: 'battery', network: 'network', connectivity: 'network', design: 'design', software: 'software',
  brand: 'general', model: 'general', color: 'design', release_date: 'general',
  launch_date: 'general', size_inch: 'display', screen_size: 'display',
  display_size: 'display', resolution: 'display', display_type: 'display',
  screen_type: 'display', ppi: 'display', refresh_rate: 'display',
  refresh_rate_hz: 'display', chipset: 'performance', processor: 'performance',
  cpu: 'performance', gpu: 'performance', ram: 'memory', ram_gb: 'memory',
  storage: 'memory', storage_gb: 'memory', storage_options_gb: 'memory',
  expandable_storage: 'memory', rear_camera: 'camera', rear_camera_main: 'camera',
  rear_camera_specs: 'camera', front_camera: 'camera', video: 'camera',
  battery: 'battery', battery_mah: 'battery', battery_capacity: 'battery',
  battery_health: 'battery', charging: 'battery', charging_wired: 'battery',
  charging_wireless: 'battery', fast_charging: 'battery', sim_type: 'network',
  network: 'network', network_5g: 'network', connectivity: 'network',
  nfc: 'network', bluetooth: 'network', wifi: 'network', infrared: 'network',
  dimensions: 'design', height: 'design', width: 'design', thickness: 'design',
  weight: 'design', weight_g: 'design', material: 'design',
  water_resistance: 'design', protection: 'design', fingerprint: 'design',
  face_unlock: 'design', os: 'software', operating_system: 'software',
  android_version: 'software', warranty: 'general', accessories: 'general',
  battery_health_percent: 'battery',
};

const HIDDEN_KEYS = new Set([
  'source', 'source_url', 'source_urls', 'fetched_at', 'verified',
  'image_url', 'image_license', 'image_attribution', 'slug', 'base_model_slug',
]);

function normalizeKey(value: string) {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function humanizeKey(value: string) {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}

function formatSpecValue(value: unknown): string | null {
  if (value == null || value === '') return null;
  if (typeof value === 'string') return value.trim() || null;
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : null;
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (Array.isArray(value)) {
    const values = value.map(formatSpecValue).filter((item): item is string => Boolean(item));
    return values.length ? values.join(', ') : null;
  }
  return null;
}

function inferGroup(key: string, parentGroup?: DeviceSpecGroup): DeviceSpecGroup {
  const normalized = normalizeKey(key);
  if (GROUP_BY_KEY[normalized]) return GROUP_BY_KEY[normalized]!;
  if (parentGroup) return parentGroup;
  return 'other';
}

export function getDeviceSpecRows(details: unknown): DeviceSpecRow[] {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return [];
  const rows: DeviceSpecRow[] = [];

  const visit = (record: Record<string, unknown>, parentGroup?: DeviceSpecGroup, prefix = '') => {
    for (const [rawKey, rawValue] of Object.entries(record)) {
      const key = normalizeKey(rawKey);
      if (!key || HIDDEN_KEYS.has(key)) continue;
      const group = inferGroup(key, parentGroup);
      if (rawValue && typeof rawValue === 'object' && !Array.isArray(rawValue)) {
        visit(rawValue as Record<string, unknown>, group, prefix ? prefix + '.' + rawKey : rawKey);
        continue;
      }
      const value = formatSpecValue(rawValue);
      if (!value) continue;
      const label = FIELD_LABELS[key] || humanizeKey(rawKey);
      rows.push({ key: prefix ? prefix + '.' + rawKey : rawKey, group, label, value });
    }
  };

  visit(details as Record<string, unknown>);
  return rows;
}

export function getDeviceSpecSources(details: unknown): string[] {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return [];
  const record = details as Record<string, unknown>;
  const values = record.source_urls ?? record.source_url;
  const sources = Array.isArray(values) ? values : [values];
  return sources.filter((value): value is string => typeof value === 'string' && /^https:\/\//i.test(value));
}

export function getDeviceSpecGroupLabel(group: DeviceSpecGroup) {
  return GROUP_LABELS[group];
}

export function flattenDeviceSpecs(details: unknown): Record<string, string> {
  return Object.fromEntries(getDeviceSpecRows(details).map(row => [row.label.toLowerCase(), row.value]));
}
