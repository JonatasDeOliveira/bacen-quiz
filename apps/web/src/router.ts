import { useEffect, useState } from 'react';

export type Route = 'inicio' | 'praticar' | 'quiz' | 'resultado' | 'estatisticas' | 'configuracoes';

const ROUTES: Route[] = ['inicio', 'praticar', 'quiz', 'resultado', 'estatisticas', 'configuracoes'];

function parse(): Route {
  const h = window.location.hash.replace(/^#\/?/, '').split(/[?/]/)[0];
  return (ROUTES as string[]).includes(h) ? (h as Route) : 'inicio';
}

/** Roteamento por hash: funciona no GitHub Pages sem configuração de servidor. */
export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const on = () => {
      setRoute(parse());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function navigate(route: Route, replace = false) {
  const hash = route === 'inicio' ? '#/' : `#/${route}`;
  if (replace) {
    history.replaceState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = hash;
  }
}
