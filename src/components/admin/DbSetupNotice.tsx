/** Shown on the live site until a database is connected in Vercel. */
export function DbSetupNotice() {
  return (
    <div className="space-y-4 text-sm">
      <p className="rounded-lg bg-amber-400/10 px-3 py-2 text-amber-200">The admin needs a database before anyone can sign in. This is a one-time, free setup in Vercel.</p>
      <ol className="list-decimal space-y-2 pl-5 text-muted">
        <li>
          Open your project in Vercel and go to the <span className="font-semibold text-paper">Storage</span> tab.
        </li>
        <li>
          Choose <span className="font-semibold text-paper">Create Database → Neon (Serverless Postgres)</span>, pick the free plan and the region closest to India (Singapore), and connect it to this project.
        </li>
        <li>
          Check that <code className="rounded bg-ink px-1.5 py-0.5 text-paper">DATABASE_URL</code> appears in Settings → Environment Variables.
        </li>
        <li>
          Go to <span className="font-semibold text-paper">Deployments</span>, open the latest one and click <span className="font-semibold text-paper">Redeploy</span>.
        </li>
        <li>Open this page again. You will see “Create the owner account”.</li>
      </ol>
    </div>
  );
}
