

import React, { useState, useEffect } from "react";
import PropTypes from "prop-types";
import { Eye, EyeOff } from 'react-feather';
import { Link, useLocation, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { User } from "@/api/entities";
import { supabase } from "@/api/supabaseClient";
import { SESSION_EXPIRED_KEY } from "@/api/authHelpers";
import { useIdleTimeout, resetIdleTimer } from "@/hooks/useIdleTimeout";
import { findModuleByPage, canAccessModule } from "@/config/modules";
import { useModuleAccess } from "@/hooks/useModuleAccess";
import { ReadOnlyZone, READ_ONLY_CSS } from "@/components/ReadOnlyContext";
import { getActingCompany } from "@/api/supabaseClient";
import {
  Building2,
  AlertTriangle,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Globe,
  ArrowRight,
  Shield,
  Lock,
  CheckCircle,
  LayoutGrid,
  ChevronDown,
  ChevronRight,
  Eye as EyeIcon
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageProvider, useLanguage } from '@/components/LanguageContext';

// Pantallas de consulta: sus campos son filtros y buscadores, así que en
// «solo ver» se quedan activos (los botones de edición sí se ocultan).
const FILTER_ONLY_PAGES = new Set(["AllRisks", "PerspectiveRisks", "DepartmentRisks", "FinAnalysisCuts"]);

// Pantallas que solo sirven para capturar: fuera del menú en «solo ver».
const EDIT_ONLY_PAGES = new Set(["AddRisk", "AddDepartment", "PerspectiveMigration"]);

const LoginScreen = ({ theme, toggleTheme, onLoginSuccess }) => {
  const { language, changeLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState('');

  // Si llegamos aquí porque la sesión expiró, avisar al usuario.
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(SESSION_EXPIRED_KEY)) {
        setError(t('sessionExpired'));
        window.sessionStorage.removeItem(SESSION_EXPIRED_KEY);
      }
    } catch (_) {
      // sessionStorage no disponible; ignorar.
    }
  }, [t]);

  const handleLogin = async () => {
    setIsLoading(true);
    setError('');
    try {
      // Limpiar cualquier sesión stale antes de iniciar sesión
      // (importante para usuarios reactivados que tenían sesión previa)
      await supabase.auth.signOut();
      await User.login(email, password);
      // Inicia la ventana de inactividad desde cero al autenticarse.
      resetIdleTimer();
      onLoginSuccess();
      // Tras iniciar sesión, ir siempre al selector de módulos (sin importar
      // en qué URL estuviera el usuario al momento de autenticarse).
      // Si el login vino de una autorización OAuth (conector MCP), regresa a
      // la pantalla de consentimiento en lugar de al selector de módulos.
      const pendingAuth = sessionStorage.getItem('oauth_authorization_id');
      if (pendingAuth) {
        sessionStorage.removeItem('oauth_authorization_id');
        navigate(`/oauth/consent?authorization_id=${encodeURIComponent(pendingAuth)}`);
        return;
      }
      navigate(createPageUrl('ModuleLauncher'));
    } catch (error) {
      console.error('Login error:', error);
      
      // Check for banned/suspended user
      // Supabase may return different errors depending on configuration:
      // - 403 with "User is banned" (standard)
      // - 500 with "Database error querying schema" (some configurations)
      const msg = (error.message || '').toLowerCase();
      const isBanned = msg.includes('banned') || 
                       msg.includes('ban') ||
                       msg.includes('database error querying schema') ||
                       error.status === 403 ||
                       error.code === 'user_banned';
      
      if (isBanned) {
        setError(t('accountSuspended'));
      } else if (msg.includes('invalid login credentials') || msg.includes('invalid') || msg.includes('credential')) {
        setError(t('invalidCredentials'));
      } else {
        setError(t('loginError'));
      }
      setIsLoading(false);
    }
  };

  const features = [
    {
      icon: Shield,
      title: t('loginFeature1Title'),
      description: t('loginFeature1Description')
    },
    {
      icon: Lock,
      title: t('loginFeature2Title'),
      description: t('loginFeature2Description')
    },
    {
      icon: CheckCircle,
      title: t('loginFeature3Title'),
      description: t('loginFeature3Description')
    }
  ];

  return (
    <div className="min-h-screen flex">
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <div 
          className="absolute inset-0"
          style={{
            background: `linear-gradient(135deg, hsl(var(--accent)), ${theme === 'light' ? '#B8860B' : '#8B7355'})`
          }}
        />
        <div className="relative z-10 flex flex-col justify-center items-center p-12 text-center">
          <div className="w-32 h-32 mb-8 bg-white/20 rounded-3xl flex items-center justify-center backdrop-blur-sm">
            <AlertTriangle className="w-16 h-16 text-white" />
          </div>
          <h1 className="text-4xl xl:text-5xl font-title text-white mb-2">{t('appName')}</h1>
          <p className="text-xl xl:text-2xl font-subtitle text-white/90 mb-6">{t('appBrand')}</p>
          <p className="text-xl text-white/90 mb-12 max-w-md">
            {t('loginHeroSubtitle')}
          </p>
          <div className="grid gap-6 max-w-sm">
            {features.map((feature, index) => (
              <div key={index} className="flex items-start gap-4 text-left">
                <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                  <feature.icon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-white font-subtitle text-sm mb-1">{feature.title}</h3>
                  <p className="text-white/80 text-xs">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md space-y-8">
          {/* Mobile Logo */}
          <div className="lg:hidden text-center mb-12">
            <div className="w-20 h-20 mx-auto mb-6 glass rounded-2xl flex items-center justify-center">
              <AlertTriangle className="w-10 h-10 text-accent" />
            </div>
            <h1 className="text-2xl font-title text-foreground mb-2">{t('appName')}</h1>
            <p className="text-muted">{t('appBrand')}</p>
          </div>

          {/* Language & Theme Controls */}
          <div className="flex justify-between items-center">
            <div className="flex gap-2">
              <Button
                onClick={() => changeLanguage(language === 'es' ? 'en' : 'es')}
                variant="outline"
                size="sm"
                className="glass hover:border-accent text-foreground border-2"
              >
                <Globe className="w-4 h-4 mr-2" />
                {language === 'es' ? 'ES' : 'EN'}
              </Button>
              <Button
                onClick={toggleTheme}
                variant="outline"
                size="sm"
                className="glass hover:border-accent text-foreground border-2"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          {/* Login Content */}
          <div className="space-y-6">
            <div className="text-center lg:text-left">
              <h2 className="text-3xl font-title text-foreground mb-3">{t('loginWelcomeTitle')}</h2>
              <p className="text-muted text-lg">{t('loginWelcomeSubtitle')}</p>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-sm flex items-center">
                <AlertTriangle className="w-4 h-4 mr-2 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Features for Mobile */}
            <div className="lg:hidden space-y-4">
              {features.map((feature, index) => (
                <div key={index} className="flex items-start gap-3 p-4 glass rounded-xl">
                  <div className="w-8 h-8 bg-accent text-accent-foreground rounded-lg flex items-center justify-center">
                    <feature.icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-subtitle text-sm text-foreground mb-1">{feature.title}</h3>
                    <p className="text-muted text-xs">{feature.description}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Email and Password Inputs */}
            <div className="space-y-4">
              <input
                type="email"
                placeholder={t('Email')}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                className="input-glass w-full p-3 rounded-xl"
              />
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder={t('Contraseña')}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  className="input-glass w-full p-3 rounded-xl pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-black dark:text-white"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <div className="flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-sm text-foreground-muted hover:text-accent transition-colors font-subtitle"
                >
                  {t('forgotPassword') || 'Forgot Password?'}
                </Link>
              </div>
              <Button
                onClick={handleLogin}
                disabled={isLoading}
                className="w-full bg-accent text-accent-foreground hover:bg-accent/90 py-4 text-lg font-subtitle"
                size="lg"
              >
                {isLoading ? (
                  <div className="flex items-center">
                    <div className="w-5 h-5 border-2 border-accent-foreground/30 border-t-accent-foreground rounded-full animate-spin mr-3" />
                    {t('loginButtonLoading')}
                  </div>
                ) : (
                  <div className="flex items-center">
                    <span>{t('loginButton')}</span>
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </div>
                )}
              </Button>

              <div className="text-center space-y-2">
                <p className="text-sm text-muted">
                  {t('loginNoAccount')}{' '}
                  <button
                    onClick={() => navigate('/register')}
                    className="text-accent hover:underline font-subtitle"
                  >
                    {t('loginRegisterLink')}
                  </button>
                </p>
                <p className="text-xs text-muted">
                  {t('loginDisclaimer')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const AppLayout = ({ children, currentPageName }) => {
  const location = useLocation();
  const [user, setUser] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [theme, setTheme] = React.useState("dark");
  const [isAdmin, setIsAdmin] = React.useState(false);
  const { language, changeLanguage, t } = useLanguage();
  // Acceso por módulo del usuario (Fase 2): para proteger las páginas.
  const {
    isAdmin: hasAdminAccess,
    grantedModules,
    loading: accessLoading,
    company,
    canEditModule,
    actingCompany,
    exitCompany,
  } = useModuleAccess();

  // Grupo del menú lateral abierto (acordeón: uno a la vez). Al navegar a
  // una página con grupo, ese grupo se abre y el anterior se cierra; el
  // usuario puede plegar el abierto o abrir otro, que cierra el anterior.
  const [openGroup, setOpenGroup] = React.useState(null);
  React.useEffect(() => {
    const mod = findModuleByPage(currentPageName);
    const page = mod?.pages.find((p) => p.pageKey === currentPageName);
    if (page?.group) setOpenGroup(page.group);
  }, [currentPageName]);

  const toggleGroup = (key) => {
    setOpenGroup((prev) => (prev === key ? null : key));
  };

  // Cierra la sesión tras 8 horas de inactividad (solo con sesión activa).
  useIdleTimeout(!!user);

  React.useEffect(() => {
    loadUser();
    const savedTheme = localStorage.getItem('app-theme') || 'dark';
    setTheme(savedTheme);

    // Listener para cambios en el estado de autenticación
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (event === 'TOKEN_REFRESHED' && !session)) {
        // Si la sesión expiró o el usuario cerró sesión
        setUser(null);
        setIsAdmin(false);
      } else if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') && session) {
        // Si el usuario inició sesión, la sesión se restauró, o el token se renovó
        loadUser();
      } else if (!session) {
        // Cualquier otro caso donde no haya sesión
        setUser(null);
        setIsAdmin(false);
      }
    });

    // Cleanup del listener cuando el componente se desmonte
    return () => {
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  // Sincroniza la clase de tema en <html> para que el contenido renderizado
  // en portales (menús desplegables, selects, popovers) herede las variables
  // de color del tema actual. Sin esto, esos menús caen al tema claro por
  // defecto y el texto queda con mal contraste en modo oscuro.
  React.useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(currentTheme => {
      const newTheme = currentTheme === 'light' ? 'dark' : 'light';
      localStorage.setItem('app-theme', newTheme);
      return newTheme;
    });
  };

  const loadUser = async () => {
    try {
      const currentUser = await User.me();
      setUser(currentUser);

      // Verificar si el usuario es admin
      const role = currentUser?.app_metadata?.role || 'user';

      setIsAdmin(role === 'admin');
    } catch {
      // Ante cualquier fallo al resolver la sesión, tratar como no autenticado
      // para que la app muestre el login en vez de quedarse rota.
      console.log("Usuario no autenticado");
      setUser(null);
      setIsAdmin(false);
    }
    setLoading(false);
  };

  const handleLogout = async () => {
    await User.logout();
    setUser(null);
    setIsAdmin(false);
  };
  
  const themeStyles = `
    @import url('https://fonts.googleapis.com/css2?family=Avenir+Next:wght@300;400;700&display=swap');
    @import url('https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@700&display=swap');
    
    :root {
      --font-title: 'Frank Ruhl Libre', serif;
      --font-subtitle: 'Avenir Next', sans-serif;
      --font-body: 'Avenir Next', sans-serif;
    }

    .light {
      --background-start: #FAF7F6;
      --background-end: #EFEBE4;
      --foreground: 0 0% 7%; /* #121212 */
      --foreground-muted: rgba(18, 18, 18, 0.7);
      --accent: 46 66% 61%; /* #DDBF5A en canales HSL: así Tailwind puede aplicar opacidad (bg-accent/10) */
      --accent-foreground: 0 0% 7%; /* #121212 */
      --card-bg: rgba(255, 255, 255, 0.25);
      --card-border: rgba(18, 18, 18, 0.15);
      --sidebar-bg: rgba(250, 247, 246, 0.3);
      --input-bg: rgba(255, 255, 255, 0.2);
      --shadow: rgba(18, 18, 18, 0.1);
      --popover-foreground: var(--foreground);
      --table-bg: rgba(250, 247, 246, 0.02);
      --table-row-hover: rgba(250, 247, 246, 0.05);
    }

    .dark {
      --background-start: #121212;
      --background-end: #1a1a1a;
      --foreground: 15 29% 97%; /* #FAF7F6 */
      --foreground-muted: rgba(250, 247, 246, 0.7);
      --accent: 46 66% 61%; /* #DDBF5A en canales HSL: así Tailwind puede aplicar opacidad (bg-accent/10) */
      --accent-foreground: 0 0% 7%; /* #121212 */
      --card-bg: rgba(250, 247, 246, 0.12);
      --card-border: rgba(221, 191, 90, 0.3);
      --sidebar-bg: rgba(250, 247, 246, 0.05);
      --input-bg: rgba(250, 247, 246, 0.1);
      --shadow: rgba(0, 0, 0, 0.3);
      --popover-foreground: var(--foreground);
      --table-bg: rgba(250, 247, 246, 0.02);
      --table-row-hover: rgba(250, 247, 246, 0.05);
    }

    body, .font-body {
      font-family: var(--font-body);
      font-weight: 300;
      color: hsl(var(--foreground));
    }

    .font-title { 
      font-family: var(--font-title); 
      font-weight: 700; 
    }
    .font-subtitle { 
      font-family: var(--font-subtitle); 
      font-weight: 700; 
    }

    .glass {
      background: var(--card-bg);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid var(--card-border);
      box-shadow: 0 8px 32px var(--shadow);
      color: hsl(var(--foreground));
    }

    /* Fix for dropdown item text color in all themes */
    .glass [role="option"],
    .glass [role="menuitem"],
    .glass [data-radix-select-item],
    .glass .select-item {
      color: hsl(var(--foreground)) !important;
    }
    
    .glass [role="option"]:hover,
    .glass [role="menuitem"]:hover,
    .glass [data-radix-select-item]:hover,
    .glass .select-item:hover {
      color: hsl(var(--foreground)) !important;
      background-color: rgba(221, 191, 90, 0.2) !important;
    }
    
    .glass-darker {
      background: var(--sidebar-bg);
      backdrop-filter: blur(25px);
      -webkit-backdrop-filter: blur(25px);
      border: 1px solid var(--card-border);
      box-shadow: 0 8px 32px var(--shadow);
    }
    
    .glass-accent {
      background: rgba(221, 191, 90, 0.9);
      backdrop-filter: blur(15px);
      -webkit-backdrop-filter: blur(15px);
      border: 1px solid rgba(221, 191, 90, 0.3);
      box-shadow: 0 8px 32px rgba(221, 191, 90, 0.2);
      color: hsl(var(--accent-foreground));
    }

    .glass-hover:hover {
      background: rgba(221, 191, 90, 0.15);
      border-color: rgba(221, 191, 90, 0.4);
      box-shadow: 0 12px 40px var(--shadow);
      transform: translateY(-2px);
      transition: all 0.3s ease;
    }

    .text-foreground { color: hsl(var(--foreground)); }
    .text-muted { color: var(--foreground-muted); }
    .text-accent { color: hsl(var(--accent)); }

    .input-glass {
      background: var(--input-bg);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border: 1px solid var(--card-border);
      color: hsl(var(--foreground));
      box-shadow: inset 0 2px 8px var(--shadow);
    }
    .input-glass::placeholder {
      color: var(--foreground-muted);
    }
    .input-glass:focus {
      border-color: hsl(var(--accent));
      box-shadow: 0 0 0 3px rgba(221, 191, 90, 0.1), inset 0 2px 8px var(--shadow);
    }

    /* Estilos específicos para botones de tema e idioma */
    .theme-button {
      transition: all 0.2s ease;
    }

    .theme-button:hover {
      background: var(--card-bg) !important;
      border-color: hsl(var(--accent)) !important;
      color: hsl(var(--foreground)) !important;
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(221, 191, 90, 0.2);
    }

    .theme-button:active {
      transform: translateY(0);
    }

    .card-glass {
      background: var(--card-bg);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid var(--card-border);
      box-shadow: 0 8px 32px var(--shadow);
      border-radius: 1.5rem;
      transition: all 0.3s ease;
    }
    
    .card-glass:hover {
      box-shadow: 0 16px 48px var(--shadow);
      transform: translateY(-4px);
      border-color: rgba(221, 191, 90, 0.3);
    }

    .nav-glass {
      background: rgba(221, 191, 90, 0.1);
      backdrop-filter: blur(15px);
      -webkit-backdrop-filter: blur(15px);
      border: 1px solid rgba(221, 191, 90, 0.2);
      box-shadow: 0 4px 16px var(--shadow);
      transition: all 0.3s ease;
    }

    .nav-glass:hover {
      background: rgba(221, 191, 90, 0.2);
      border-color: rgba(221, 191, 90, 0.4);
    }

    .nav-glass.active {
      background: hsl(var(--accent));
      color: hsl(var(--accent-foreground));
      box-shadow: 0 8px 24px rgba(221, 191, 90, 0.3);
      border-color: hsl(var(--accent));
    }

    .button-glass {
      background: rgba(221, 191, 90, 0.8);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border: 1px solid rgba(221, 191, 90, 0.3);
      box-shadow: 0 4px 16px rgba(221, 191, 90, 0.2);
      color: hsl(var(--accent-foreground));
      transition: all 0.3s ease;
    }

    .button-glass:hover {
      background: hsl(var(--accent));
      box-shadow: 0 8px 24px rgba(221, 191, 90, 0.3);
      transform: translateY(-2px);
    }

    /* Estilos específicos para tablas */
    .table-glass {
      background: var(--table-bg);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }

    .table-glass tbody tr:hover {
      background: var(--table-row-hover) !important;
    }

    /* Impresión: el papel es blanco aunque la app esté en tema oscuro, así
       que el texto, el texto atenuado y los bordes vuelven a los valores del
       tema claro, y los vidrios quedan transparentes (sin fondo, desenfoque
       ni sombra). */
    @media print {
      .dark {
        --foreground: 0 0% 7%;
        --foreground-muted: rgba(18, 18, 18, 0.7);
        --card-border: rgba(18, 18, 18, 0.15);
      }
      .glass, .glass-darker {
        background: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        box-shadow: none !important;
      }
    }
  `;

  if (loading) {
    return (
      <div className={`min-h-screen ${theme} flex items-center justify-center`}>
        <div 
          className="min-h-screen w-full"
          style={{
            background: `radial-gradient(ellipse at top, ${theme === 'light' ? 'rgba(221, 191, 90, 0.3)' : 'rgba(221, 191, 90, 0.1)'}, transparent), linear-gradient(135deg, var(--background-start), var(--background-end))`
          }}
        >
          <style>{themeStyles}</style>
          <div className="flex items-center justify-center min-h-screen">
            <div className="glass rounded-2xl p-8">
              <div className="w-8 h-8 border-4 border-accent/30 border-t-accent rounded-full animate-spin"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className={`min-h-screen ${theme} font-body`}>
        <div 
          className="min-h-screen"
          style={{
            background: `linear-gradient(135deg, var(--background-start), var(--background-end))`
          }}
        >
          <style>{themeStyles}</style>
          <LoginScreen theme={theme} toggleTheme={toggleTheme} onLoginSuccess={loadUser} />
        </div>
      </div>
    );
  }

  // El menú lateral se acota al módulo activo (según la página actual).
  // En el selector de módulos y el placeholder "en desarrollo" no hay módulo,
  // así que se muestra una barra superior mínima en vez del menú de módulo.
  const activeModule = findModuleByPage(currentPageName);
  const isLauncherMode = !activeModule;

  // Estructura del menú: items sueltos y secciones plegables (grupos).
  const toNavItem = (p) => ({
    name: t(p.nameKey),
    href: p.external || createPageUrl(p.pageKey),
    icon: p.icon,
    external: !!p.external,
  });
  const navStructure = [];
  if (activeModule) {
    const groupIndex = {};
    // En «solo ver» no se ofrecen las pantallas que solo sirven para capturar.
    const navReadOnly =
      !accessLoading && !actingCompany && !(isAdmin || hasAdminAccess) && !canEditModule(activeModule.key);
    activeModule.pages
      .filter((p) => !p.hidden && !(navReadOnly && EDIT_ONLY_PAGES.has(p.pageKey)))
      .forEach((p) => {
        if (!p.group) {
          navStructure.push({ type: "link", ...toNavItem(p) });
          return;
        }
        if (!groupIndex[p.group]) {
          const def = (activeModule.groups || []).find((g) => g.key === p.group);
          groupIndex[p.group] = {
            type: "group",
            key: p.group,
            name: def ? t(def.nameKey) : p.group,
            items: [],
          };
          navStructure.push(groupIndex[p.group]);
        }
        groupIndex[p.group].items.push(toNavItem(p));
      });
  }

  // Protección de acceso: si el usuario entra (por URL) a una página de un
  // módulo al que no tiene acceso, no se la mostramos.
  // Se considera admin si CUALQUIERA de las dos fuentes de rol lo confirma
  // (el loadUser del Layout o el hook de acceso), para que un admin nunca
  // quede bloqueado por un fallo puntual de carga.
  // En modo mentor (dentro de la empresa de un cliente) nadie es admin.
  const effectiveAdmin = !actingCompany && (isAdmin || hasAdminAccess);
  const accessChecked = !accessLoading;
  const deniedModuleAccess =
    activeModule &&
    accessChecked &&
    !canAccessModule(activeModule, { isAdmin: effectiveAdmin, grantedModules });

  // Módulo en «solo ver» para este usuario: se avisa arriba de la página.
  const readOnlyModule =
    !!activeModule && accessChecked && !effectiveAdmin && !canEditModule(activeModule.key);

  // Modo mentor recién abierto: hasta confirmar que el acceso sigue vigente
  // no se pinta la página, para que no intente cargar datos que ya no puede ver.
  if (accessLoading && getActingCompany()) {
    return (
      <div className={`min-h-screen font-body ${theme}`}>
        <div
          className="min-h-screen flex items-center justify-center"
          style={{ background: `linear-gradient(135deg, var(--background-start), var(--background-end))` }}
        >
          <style>{themeStyles}</style>
          <div className="w-8 h-8 border-4 border-accent/30 border-t-accent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (deniedModuleAccess) {
    return (
      <div className={`min-h-screen font-body ${theme}`}>
        <div
          className="min-h-screen flex items-center justify-center p-6"
          style={{ background: `linear-gradient(135deg, var(--background-start), var(--background-end))` }}
        >
          <style>{themeStyles}</style>
          <div className="glass rounded-3xl p-10 max-w-md text-center">
            <div className="w-14 h-14 mx-auto mb-5 rounded-2xl bg-red-500/15 flex items-center justify-center">
              <Lock className="w-7 h-7 text-red-500" />
            </div>
            <h1 className="font-title text-2xl mb-2">{t('moduleAccessDeniedTitle')}</h1>
            <p className="text-muted mb-6">{t('moduleAccessDeniedDesc')}</p>
            <Link to={createPageUrl('ModuleLauncher')}>
              <Button className="bg-accent text-accent-foreground hover:bg-accent/90">
                <LayoutGrid className="w-4 h-4 mr-2" /> {t('moduleBackToLauncher')}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen font-body ${theme}`}>
      <div 
        className="min-h-screen"
        style={{
          background: `radial-gradient(ellipse at top left, ${theme === 'light' ? 'rgba(221, 191, 90, 0.15)' : 'rgba(221, 191, 90, 0.05)'}, transparent), radial-gradient(ellipse at bottom right, ${theme === 'light' ? 'rgba(221, 191, 90, 0.1)' : 'rgba(221, 191, 90, 0.03)'}, transparent), linear-gradient(135deg, var(--background-start), var(--background-end))`
        }}
      >
        <style>{themeStyles}</style>

        {/* Modo mentor: aviso fijo de que se trabaja con los datos de un cliente */}
        {actingCompany && (
          <div className={`sticky top-0 z-50 print:hidden bg-indigo-600 text-white ${isLauncherMode ? '' : 'lg:ml-80'}`}>
            <div className="max-w-7xl mx-auto px-6 lg:px-12 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <EyeIcon className="w-4 h-4 flex-shrink-0" />
              <span className="flex-grow min-w-0">
                {t('mentorModeBanner')}{' '}
                <strong className="font-subtitle">{actingCompany.name}</strong>
              </span>
              <Link to={createPageUrl('ChangeLog')} className="underline underline-offset-4 hover:no-underline">
                {t('changeLogTitle')}
              </Link>
              <button
                type="button"
                onClick={exitCompany}
                className="rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 font-subtitle"
              >
                {t('mentorModeExit')}
              </button>
            </div>
          </div>
        )}

        {/* Barra superior: selector de módulos y placeholder "en desarrollo" */}
        {isLauncherMode && (
          <header className={`${actingCompany ? '' : 'sticky top-0'} z-30 glass-darker print:hidden`}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="font-title text-base sm:text-lg leading-tight text-foreground">{t('appName')}</h1>
                <p className="text-xs text-accent">{t('appBrand')}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button onClick={toggleTheme} variant="ghost" size="icon" className="nav-glass" title={theme === 'light' ? t('darkMode') : t('lightMode')}>
                  {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </Button>
                <Button onClick={() => changeLanguage(language === 'es' ? 'en' : 'es')} variant="ghost" size="icon" className="nav-glass">
                  <Globe className="w-4 h-4" />
                </Button>
                {company && !actingCompany && (
                  <Link to={createPageUrl('Company')}>
                    {/* En el teléfono va solo el icono: con el nombre, la barra se
                        salía de la pantalla. */}
                    <Button variant="ghost" className="nav-glass text-foreground max-w-[16rem] px-2.5 sm:px-4" title={t('companyMyCompany')} aria-label={`${t('companyMyCompany')}: ${company.name}`}>
                      <Building2 className="w-4 h-4 sm:mr-2 flex-shrink-0" />
                      <span className="hidden sm:inline font-subtitle text-sm truncate">{company.name}</span>
                    </Button>
                  </Link>
                )}
                <Button onClick={handleLogout} variant="ghost" size="icon" className="nav-glass text-foreground" title={t('logout')}>
                  <LogOut className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </header>
        )}

        {/* Mobile Menu Button (solo dentro de un módulo) */}
        {!isLauncherMode && (
          <div className="lg:hidden print:hidden fixed top-6 left-6 z-50">
            <Button onClick={() => setSidebarOpen(!sidebarOpen)} size="icon" className="glass">
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        )}

        {/* Sidebar (solo dentro de un módulo) */}
        {!isLauncherMode && (
        <div className={`fixed inset-y-0 left-0 z-40 w-80 transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
          <div className="h-full glass-darker p-8 flex flex-col">
            <div className="mb-8">
              {/* Miga de pan: Módulos › [módulo actual]. El enlace "Módulos"
                  regresa al selector; va en dorado para que sea evidente. */}
              <Link
                to={createPageUrl('ModuleLauncher')}
                onClick={() => setSidebarOpen(false)}
                className="group inline-flex items-center gap-2 font-subtitle text-sm text-accent hover:underline underline-offset-4 transition-colors mb-3"
                title={t('moduleBackToLauncher')}
              >
                <span className="w-7 h-7 rounded-lg glass flex items-center justify-center group-hover:border-accent transition-colors">
                  <LayoutGrid className="w-4 h-4" />
                </span>
                {t('moduleBackToLauncher')}
                <ChevronRight className="w-4 h-4 text-muted" />
              </Link>
              <div className="flex items-center gap-3">
                {activeModule?.icon && (
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${activeModule.bg}`}>
                    <activeModule.icon className={`w-5 h-5 ${activeModule.accent}`} />
                  </div>
                )}
                <div>
                  <h1 className="font-title text-lg text-foreground leading-tight">
                    {activeModule ? t(activeModule.nameKey) : ''}
                  </h1>
                  <p className="text-xs text-accent">{t('professionalManagement')}</p>
                </div>
              </div>
            </div>

            <nav className="space-y-2 flex-grow overflow-y-auto pr-1">
              {navStructure.map((entry) => {
                const currentPath = location.pathname;

                // Renderizador común para un item de navegación.
                const renderItem = (item, compact = false) => {
                  const isActive = !item.external && currentPath === item.href;
                  const className = compact
                    ? `flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all text-sm ${
                        isActive ? 'nav-glass active' : 'nav-glass'
                      }`
                    : `flex items-center gap-4 px-6 py-4 rounded-2xl transition-all ${
                        isActive ? 'nav-glass active' : 'nav-glass'
                      }`;
                  if (item.external) {
                    return (
                      <a
                        key={item.href}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setSidebarOpen(false)}
                        className={className}
                      >
                        <item.icon className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
                        <span className="font-subtitle text-sm">{item.name}</span>
                      </a>
                    );
                  }
                  return (
                    <Link
                      key={item.href}
                      to={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={className}
                    >
                      <item.icon className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
                      <span className="font-subtitle text-sm">{item.name}</span>
                    </Link>
                  );
                };

                if (entry.type === 'link') return renderItem(entry);

                // Sección plegable
                const open = openGroup === entry.key;
                const hasActiveChild = entry.items.some(
                  (it) => !it.external && currentPath === it.href
                );
                return (
                  <div key={entry.key} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => toggleGroup(entry.key)}
                      className={`w-full flex items-center justify-between px-6 py-3 rounded-2xl nav-glass transition-all ${
                        hasActiveChild && !open ? 'text-accent' : ''
                      }`}
                      aria-expanded={open}
                    >
                      <span className="text-xs font-subtitle uppercase tracking-wider">
                        {entry.name}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-[10px] text-muted">{entry.items.length}</span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`}
                        />
                      </span>
                    </button>
                    {open && (
                      <div className="space-y-1 pl-3">
                        {entry.items.map((item) => renderItem(item, true))}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
            
            {/* User & Controls Section */}
            <div className="space-y-2">
              {/* Regreso al selector de módulos (complementa la miga de pan
                  de arriba: visible aunque el usuario esté hasta abajo). */}
              <Link
                to={createPageUrl('ModuleLauncher')}
                onClick={() => setSidebarOpen(false)}
                className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-2xl glass border border-accent/40 text-accent hover:bg-accent/10 hover:border-accent transition-all font-subtitle text-sm"
              >
                <LayoutGrid className="w-4 h-4" />
                {t('moduleBackToLauncherLong')}
              </Link>
              <div className="flex gap-2">
                <Button
                  onClick={toggleTheme}
                  variant="ghost"
                  className="w-full justify-start nav-glass"
                >
                  {theme === 'light' ? <Moon className="w-4 h-4 mr-3" /> : <Sun className="w-4 h-4 mr-3" />}
                  <span className="font-subtitle text-sm">
                    {theme === 'light' ? t('darkMode') : t('lightMode')}
                  </span>
                </Button>
                <Button 
                  onClick={() => changeLanguage(language === 'es' ? 'en' : 'es')}
                  variant="ghost" 
                  size="icon"
                  className="nav-glass"
                >
                  <Globe className="w-4 h-4" />
                </Button>
              </div>
              
              <div className="glass rounded-2xl p-4">
                <h3 className="font-subtitle text-sm text-foreground mb-1">{user.user_metadata?.full_name || user.full_name || user.email}</h3>
                <p className="text-xs text-accent truncate mb-3">{user.email}</p>
                {company && !actingCompany && (
                  <Link
                    to={createPageUrl('Company')}
                    className="flex items-center gap-1.5 text-xs text-muted hover:text-accent mb-3 min-w-0"
                    title={t('companyMyCompany')}
                  >
                    <Building2 className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="truncate">{company.name}</span>
                  </Link>
                )}
                <span className="inline-block px-3 py-1 text-xs rounded-full glass border border-accent/30 text-accent">
                  {user.app_metadata?.role || 'user'}
                </span>
              </div>
              
              <Button 
                onClick={handleLogout} 
                variant="ghost" 
                className="w-full justify-start nav-glass text-foreground"
              >
                <LogOut className="w-4 h-4 mr-3" />
                <span className="font-subtitle text-sm">{t('logout')}</span>
              </Button>
            </div>
          </div>
        </div>
        )}

        {/* Mobile Overlay (solo dentro de un módulo) */}
        {!isLauncherMode && sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Main Content */}
        <div className={isLauncherMode ? '' : 'lg:pl-80'}>
          <main className="p-6 lg:p-12">
            <div className="max-w-7xl mx-auto">
              {readOnlyModule && (
                <div className="mb-6 flex items-center gap-3 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm print:hidden">
                  <style>{READ_ONLY_CSS}</style>
                  <EyeIcon className="w-4 h-4 text-amber-500 flex-shrink-0" />
                  <span>
                    <strong className="font-subtitle">{t('readOnlyTitle')}</strong>{' '}
                    {t('readOnlyDesc')}
                  </span>
                </div>
              )}
              <ReadOnlyZone active={readOnlyModule} keepInputs={FILTER_ONLY_PAGES.has(currentPageName)}>
                {children}
              </ReadOnlyZone>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

export default function LayoutWrapper({ children, currentPageName }) {
  return (
    <LanguageProvider>
      <AppLayout currentPageName={currentPageName}>
        {children}
      </AppLayout>
    </LanguageProvider>
  );
}

LoginScreen.propTypes = {
  theme: PropTypes.string,
  toggleTheme: PropTypes.func,
  onLoginSuccess: PropTypes.func,
};

const layoutProps = {
  children: PropTypes.node,
  currentPageName: PropTypes.string,
};
AppLayout.propTypes = layoutProps;
LayoutWrapper.propTypes = layoutProps;
