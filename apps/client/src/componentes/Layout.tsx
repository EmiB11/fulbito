import { NavLink, Outlet } from 'react-router-dom';

/**
 * Layout común (spec 9.1): barra de navegación, enlace "saltar al
 * contenido" y región principal donde cada ruta renderiza su pantalla.
 */
export function Layout() {
  return (
    <>
      <a className="saltar-al-contenido" href="#contenido">
        Saltar al contenido
      </a>
      <header className="cabecera">
        <h1>Fulbito</h1>
        <nav aria-label="Principal">
          <NavLink
            to="/reservas/nueva"
            className={({ isActive }) => (isActive ? 'enlace-activo' : undefined)}
          >
            Nueva reserva
          </NavLink>
          <NavLink
            to="/reservas"
            className={({ isActive }) => (isActive ? 'enlace-activo' : undefined)}
          >
            Reservas
          </NavLink>
          <NavLink
            to="/asistente"
            className={({ isActive }) => (isActive ? 'enlace-activo' : undefined)}
          >
            Asistente
          </NavLink>
        </nav>
      </header>
      <main id="contenido" className="contenido">
        <Outlet />
      </main>
      <footer className="pie">
        <p>Fulbito — MVP de reservas de canchas.</p>
      </footer>
    </>
  );
}
