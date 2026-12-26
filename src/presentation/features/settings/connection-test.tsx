import { useState } from 'react';
import { testConnection, type TestResult } from '../../../data/image/test-connection.ts';
import type { Settings } from '../../../domain/model/types.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { Button } from '../../ui/button.tsx';

export function ConnectionTest({ settings }: { settings: Settings }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);

  const run = async () => {
    setBusy(true);
    setResult(null);
    setResult(await testConnection(settings));
    setBusy(false);
  };

  return (
    <div className="conn-test">
      <div className="conn-row">
        <Button size="sm" onClick={() => void run()} disabled={busy}>
          {busy ? t('testing') : t('testConn')}
        </Button>
        <span className="muted small">{t('testConnHint')}</span>
      </div>
      {result ? (
        <p className={`conn-result${result.ok ? ' is-ok' : ' is-err'}`}>{result.message}</p>
      ) : null}
    </div>
  );
}
