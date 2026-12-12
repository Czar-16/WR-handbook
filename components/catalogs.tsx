import routeInventory from '@/content/route-inventory.json';
import { apiRouteDocs, pageRoutes } from '@/content/routes';
import { featureLessons } from '@/content/features';
import featureOptions from '@/content/feature-options.json';

const pagesByPath = new Map(pageRoutes.map((route) => [route.path, route]));
const apiByPath = new Map(apiRouteDocs.map((route) => [route.path, route]));

function SourceLink({ path }: { path: string }) {
  return <a href={`/source/?file=${encodeURIComponent(path)}`}>Read {path} ↗</a>;
}

export function RouteCatalog() {
  const pages = routeInventory.pages;
  const apis = routeInventory.apis;
  return <section className="catalog-section">
    <p className="body-copy">A browser route is a page a person visits. An API route is a request the browser or a payment provider sends to the server. The path and methods below are built from the WarRoom source snapshot; each entry links to its implementation.</p>
    <h2>Pages ({pages.length})</h2>
    <div className="catalog-grid">{pages.map((route) => {
      const doc = pagesByPath.get(route.path);
      return <article className="catalog-card" key={route.path}><div className="catalog-card-heading"><code>{route.path}</code><span>{doc?.name ?? 'Page'}</span></div><p>{doc?.purpose ?? 'This page exists in the route tree; its overview needs a route note.'}</p><p><strong>Example:</strong> {doc?.example ?? 'Open this page in the browser to see its current behavior.'}</p><SourceLink path={route.source}/></article>;
    })}</div>
    <h2>API endpoints ({apis.length})</h2>
    <p className="body-copy">For example, a page asks <code>GET /api/workspace</code> for the account workspace. The server checks the signed-in owner, reads the database, and returns JSON. A mutation uses <code>POST</code> to ask the server to validate and save a change.</p>
    <div className="catalog-grid">{apis.map((route) => {
      const doc = apiByPath.get(route.path);
      return <article className="catalog-card api-card" key={route.path}><div className="catalog-card-heading"><code>{route.path}</code><span>{doc?.name ?? 'API route'}</span></div><p>{doc?.purpose ?? 'This handler exists in the route tree; its overview needs a route note.'}</p><p><strong>Access:</strong> {doc?.access ?? 'See the linked handler for access rules.'}</p><div className="method-list">{route.methods.map((method) => <section key={method}><h3><code>{method}</code></h3><p>{doc?.methods[method] ?? 'See the handler source for this method.'}</p></section>)}</div><p><strong>Example:</strong> {doc?.example ?? 'See the handler source for its request and response shape.'}</p><SourceLink path={route.source}/></article>;
    })}</div>
  </section>;
}

export function FeatureCatalog() {
  return <section className="feature-catalog"><p className="body-copy">Each entry starts with what the person sees, then follows one ordinary use into the implementation details. Expand the exact settings and media catalogs when you need a complete option list.</p><div className="catalog-grid">{featureLessons.map((feature) => <article className="catalog-card feature-card" key={feature.title}><p className="eyebrow">FEATURE GUIDE</p><h3>{feature.title}</h3><p>{feature.plain}</p><p><strong>Example:</strong> {feature.example}</p><details><summary>How it works in the code</summary><p>{feature.deeper}</p><SourceLink path={feature.source}/></details></article>)}</div><h2>Complete settings and media catalogs</h2><details className="catalog-card option-inventory"><summary>All {featureOptions.settings.length} saved setting fields</summary><p>These are the setting names defined by the feature inventory and validated by the application.</p><ul className="option-list">{featureOptions.settings.map((name) => <li key={name}><code>{name}</code></li>)}</ul><SourceLink path="docs/feature-inventory.md"/></details>{featureOptions.choices.map((group) => <details className="catalog-card option-inventory" key={group.name}><summary>{group.name} ({group.items.length})</summary><ul className="option-list">{group.items.map((item) => <li key={item}>{item}</li>)}</ul><SourceLink path="docs/feature-inventory.md"/></details>)}<details className="catalog-card option-inventory"><summary>Environment library ({featureOptions.environments.length} entries)</summary><div className="table-scroll"><table><thead><tr><th>Name</th><th>Category</th><th>Source asset</th></tr></thead><tbody>{featureOptions.environments.map((item) => <tr key={item.id}><td>{item.name}<br/><code>{item.id}</code></td><td>{item.category}</td><td>{item.asset}</td></tr>)}</tbody></table></div><SourceLink path="docs/feature-inventory.md"/></details><details className="catalog-card option-inventory"><summary>Sound library ({featureOptions.sounds.length} channels)</summary><div className="table-scroll"><table><thead><tr><th>Name</th><th>Category</th><th>Channel ID</th><th>Source</th></tr></thead><tbody>{featureOptions.sounds.map((item) => <tr key={item.id}><td>{item.name}</td><td>{item.category}</td><td><code>{item.id}</code></td><td>{item.source}</td></tr>)}</tbody></table></div><SourceLink path="docs/feature-inventory.md"/></details></section>;
}
