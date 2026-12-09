import { getDeviceSpecGroupLabel, getDeviceSpecRows, getDeviceSpecSources } from '@/types/device-specs';

interface DeviceSpecificationsProps {
  details: unknown;
}

const GROUP_ORDER = ['general', 'display', 'performance', 'memory', 'camera', 'battery', 'network', 'design', 'software', 'other'] as const;

export function DeviceSpecifications({ details }: DeviceSpecificationsProps) {
  const rows = getDeviceSpecRows(details);
  const sources = getDeviceSpecSources(details);

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-[#E7E2D9] bg-white/70 p-5 text-sm text-muted-foreground">
        Les caractéristiques techniques détaillées n’ont pas encore été renseignées pour cet appareil.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {GROUP_ORDER.map(group => {
        const groupRows = rows.filter(row => row.group === group);
        if (!groupRows.length) return null;
        return (
          <section key={group} className="rounded-xl border border-[#E7E2D9] bg-white/70 p-4 sm:p-5">
            <h3 className="mb-2 text-base font-semibold text-[#17212B]">{getDeviceSpecGroupLabel(group)}</h3>
            <p className="mb-3 text-xs text-muted-foreground">Caractéristiques déclarées dans l’annonce, à confirmer auprès du vendeur.</p>
            <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
              {groupRows.map(row => (
                <div key={row.key} className="flex min-w-0 justify-between gap-3 border-b border-[#E7E2D9] py-2 text-sm">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-[#17212B]">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
      {sources.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Sources des caractéristiques : {sources.map((source, index) => (
            <a key={source} href={source} target="_blank" rel="noopener noreferrer" className="ml-1 underline underline-offset-2">
              {index + 1}
            </a>
          ))}
        </p>
      )}
    </div>
  );
}
