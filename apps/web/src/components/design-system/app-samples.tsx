'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  House,
  Inbox,
  Pencil,
  ShieldAlert,
  Trash2,
  TriangleAlert,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { MeProvider } from '@/components/access-context';
import { AccountMenu } from '@/components/account-menu';
import { AuthField, PasswordField } from '@/components/auth/auth-fields';
import { AuthActions, AuthAlert, AuthButton, AuthFrame } from '@/components/auth/auth-frame';
import { LinkedText } from '@/components/base/linked-text';
import { MoreNote } from '@/components/base/more-note';
import { NameAvatar } from '@/components/base/name-avatar';
import { PanelButton, ReadingPanel, useReadingList } from '@/components/base/reading-panel';
import { RecordLink } from '@/components/base/record-link';
import { BrandLogo } from '@/components/brand-logo';
import { GlobalSearch } from '@/components/layout/global-search';
import { NavItem } from '@/components/layout/nav-item';
import { PageNotFound } from '@/components/layout/page-not-found';
import { PageActions, PageTrailProvider, usePageTrail } from '@/components/layout/page-trail';
import { SearchWindow } from '@/components/layout/search-window';
import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';
import { CatalogSelect, CatalogSwitch } from '@/components/settings/catalog-ui';
import { CopyField, KeptCheckbox } from '@/components/settings/copy-field';
import { RowMenu } from '@/components/settings/row-menu';
import { SettingsGroup } from '@/components/settings/settings-group';
import { SettingsPage } from '@/components/settings/settings-page';
import { SettingsRow } from '@/components/settings/settings-row';
import { SignInNotice } from '@/components/settings/sign-in-notice';
import { StandaloneMessage } from '@/components/standalone-message';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { appHome } from '@/lib/access';
import { tasks } from '@/mock/tasks';
import { exampleMe } from './example';
import { Labeled, Sample, Section } from './parts';

/** Its own cache: the fictitious person never becomes the one of the app, nor the other way around. */
function WithPerson({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <MeProvider me={exampleMe}>{children}</MeProvider>
    </QueryClientProvider>
  );
}

const names = [
  'Ana Exemplo',
  'Bruno Modelo',
  'Carla Amostra',
  'Diego Protótipo',
  'Elisa Padrão',
  'Fábio Exemplo',
  'Organização Exemplo',
];

export function PeopleSection() {
  return (
    <Section id="pessoas" description="O que aparece ao lado de quase todo registro.">
      <Sample of="name-avatar" className="flex flex-wrap items-end gap-4">
        {names.map((name) => (
          <Labeled key={name} label={name}>
            <NameAvatar name={name} />
          </Labeled>
        ))}
        <Labeled label="sem nome">
          <NameAvatar name="" />
        </Labeled>
        <Labeled label="maior, com className">
          <NameAvatar name="Ana Exemplo" className="rounded-row size-10 text-base" />
        </Labeled>
      </Sample>
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="linked-text">
          <LinkedText
            text={
              'O resumo está em https://example.com/aurora.\nQualquer dúvida, fale com a equipe.'
            }
          />
        </Sample>
        <Sample of="record-link">
          <RecordLink
            href="/records"
            className="font-title text-ink underline-offset-2 hover:underline"
          >
            Projeto Aurora
          </RecordLink>
        </Sample>
        <Sample of="more-note">
          <MoreNote more shown={50} />
        </Sample>
        <Sample of="brand-logo">
          <BrandLogo className="gap-0.5" markClassName="w-9" nameClassName="text-[17px]" />
        </Sample>
      </div>
    </Section>
  );
}

function SidebarSample() {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="bg-background relative isolate h-[480px] overflow-hidden rounded-lg p-1.5 **:data-[slot=sidebar]:relative **:data-[slot=sidebar]:top-0 **:data-[slot=sidebar]:m-0 **:data-[slot=sidebar]:h-full">
      <Sidebar compact collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
    </div>
  );
}

function SearchSample() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Abrir a busca
      </Button>
      {open ? <SearchWindow onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function TopbarPage() {
  usePageTrail([{ label: 'Projetos', href: '/board' }, { label: 'Projeto Aurora' }]);
  return (
    <>
      <Topbar />
      <PageActions>
        <Button variant="outline">Compartilhar</Button>
        <Button>Editar</Button>
      </PageActions>
    </>
  );
}

const messages = tasks.slice(0, 5);

/** `data-slot="page"` is where the panel goes: in the app, the page; here, this box. */
function PanelSample() {
  const [open, setOpen] = useState<string | null>(null);
  const index = messages.findIndex(({ id }) => id === open);
  const list = useReadingList(open, index);
  const go = (to: number) => {
    const next = messages[to];
    return next ? () => setOpen(next.id) : null;
  };
  return (
    <div data-slot="page" className="relative h-80 overflow-hidden rounded-lg">
      <div {...list} aria-label="Itens para ler" role="group" className="p-2 outline-none">
        {messages.map(({ id, title }) => (
          <button
            key={id}
            type="button"
            data-reading-row={id}
            onClick={() => setOpen(id)}
            className="hover:bg-hover focus-visible:ring-ring flex h-10 w-full items-center gap-2 truncate rounded-md px-3 text-left outline-none focus-visible:ring-2"
          >
            {title}
          </button>
        ))}
      </div>
      {open && index >= 0 ? (
        <ReadingPanel
          label={messages[index]!.title}
          open={open}
          onClose={() => setOpen(null)}
          onPrevious={go(index - 1)}
          onNext={go(index + 1)}
          actions={<PanelButton icon={Pencil} label="Editar" />}
        >
          <div className="space-y-2 overflow-y-auto p-5">
            <p className="text-h2">{messages[index]!.title}</p>
            <p className="text-ink-muted">Use as setas do topo para trocar de item.</p>
          </div>
        </ReadingPanel>
      ) : null}
    </div>
  );
}

const box = 'overflow-hidden p-0';

export function StructureSection() {
  return (
    <WithPerson>
      <Section
        id="estrutura"
        description="As peças em volta de cada tela. O menu, a busca e a trilha saem da mesma lista de telas (nav-config)."
      >
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Sample of="sidebar" className="p-0">
            <SidebarSample />
          </Sample>
          <div className="min-w-0 space-y-6">
            <Sample of="nav-item">
              <ul className="max-w-52 space-y-0.5">
                <li>
                  <NavItem active href="#nav-item" icon={House} label="Ativo" />
                </li>
                <li>
                  <NavItem href="#nav-item" icon={Users} label="Normal" />
                </li>
                <li>
                  <NavItem
                    href="#nav-item"
                    icon={Inbox}
                    label="Com contador"
                    counter={{ value: 3, label: '3 itens novos' }}
                  />
                </li>
                <li className="w-8">
                  <NavItem collapsed href="#nav-item" icon={Building2} label="Recolhido" />
                </li>
              </ul>
            </Sample>
            <Sample of="global-search">
              <div className="flex max-w-60 items-center gap-3">
                <GlobalSearch />
                <GlobalSearch collapsed className="w-8" />
              </div>
            </Sample>
            <Sample of="search-window">
              <SearchSample />
            </Sample>
            <Sample of="account-menu">
              <AccountMenu />
            </Sample>
          </div>
        </div>
        <Sample of="topbar" className={box}>
          <PageTrailProvider>
            <TopbarPage />
          </PageTrailProvider>
        </Sample>
        <Sample of="page-trail">
          <p className="text-body text-ink-muted">
            A barra acima foi feita assim: a página chama <code>usePageTrail</code> com os nomes e
            põe os botões dentro de <code>PageActions</code>. O <code>PageTrailProvider</code> já
            está em volta do app.
          </p>
        </Sample>
        <Sample of="reading-panel" className="p-0">
          <PanelSample />
        </Sample>
        <div className="grid gap-6 lg:grid-cols-2">
          <Sample of="page-not-found">
            <PageNotFound />
          </Sample>
          <Sample of="desktop-frame">
            <p className="text-body text-ink-muted mb-3">
              Ocupa a janela toda, por isso não cabe em uma amostra.
            </p>
            <Button asChild variant="outline">
              <Link href={appHome}>Ver no app</Link>
            </Button>
          </Sample>
        </div>
      </Section>
    </WithPerson>
  );
}

export function AccessSection() {
  return (
    <Section
      id="acesso"
      description="Telas curtas, com um cartão no meio. Em tela estreita o cartão ocupa a tela."
    >
      <Sample of="auth-frame" className={`${box} *:min-h-0`}>
        <AuthFrame title="Entrar" subtitle="Use o e-mail da sua organização.">
          <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
            <AuthAlert>E-mail ou senha não conferem.</AuthAlert>
            <AuthField
              required
              id="ds-login-email"
              label="E-mail"
              type="email"
              autoComplete="off"
              defaultValue="pessoa@example.com"
            />
            <PasswordField required id="ds-login-password" autoComplete="new-password" />
            <AuthActions>
              <AuthButton type="submit">Entrar</AuthButton>
            </AuthActions>
          </form>
        </AuthFrame>
      </Sample>
      <Sample of="auth-fields" className="grid gap-5 sm:grid-cols-2">
        <AuthField
          id="ds-auth-name"
          label="Nome"
          autoComplete="off"
          placeholder="Como quer ser chamado"
        />
        <AuthField
          required
          id="ds-auth-code"
          label="Código"
          autoComplete="off"
          defaultValue="123"
          error="O código tem seis números."
        />
        <PasswordField
          id="ds-auth-password"
          autoComplete="new-password"
          error="Use uma senha mais longa."
        />
      </Sample>
      <Sample of="standalone-message" className={`${box} *:min-h-0`}>
        <StandaloneMessage
          icon={<TriangleAlert aria-hidden="true" className="size-4" />}
          title="Algo deu errado"
          actions={<Button>Tentar de novo</Button>}
        >
          <p>Seus dados estão guardados. Tente abrir a tela outra vez.</p>
        </StandaloneMessage>
      </Sample>
    </Section>
  );
}

const zones = [
  { value: 'sp', label: 'São Paulo' },
  { value: 'manaus', label: 'Manaus', badge: '-1 h' },
  { value: 'noronha', label: 'Noronha', badge: '+1 h' },
];

function PreferenceRows() {
  const [mail, setMail] = useState(true);
  const [zone, setZone] = useState('sp');
  return (
    <>
      <div className="flex items-center gap-4">
        <span className="min-w-0 flex-1">
          <span className="block font-medium">Resumo por e-mail</span>
          <span className="text-ink-muted">Toda segunda de manhã.</span>
        </span>
        <CatalogSwitch label="Resumo por e-mail" value={mail} onChange={setMail} />
      </div>
      <div className="flex items-center gap-4">
        <span className="min-w-0 flex-1 font-medium">Fuso horário</span>
        <span className="w-44">
          <CatalogSelect
            label="Fuso horário"
            searchLabel="Buscar fuso"
            value={zone}
            options={zones}
            onChange={setZone}
          />
        </span>
      </div>
    </>
  );
}

export function SettingsSection() {
  return (
    <Section
      id="ajustes"
      description="Uma coluna de grupos, com o próprio menu ao lado. O que muda na hora usa interruptor; o resto tem botão de salvar."
    >
      <Sample of="settings-page" className="settings-content quiet-lines space-y-8">
        <WithPerson>
          <SettingsPage title="Notificações">Só aparece para quem entrou.</SettingsPage>
        </WithPerson>
      </Sample>
      <Sample of="settings-group" className="grid gap-4 lg:grid-cols-2">
        <SettingsGroup
          title="Dados da organização"
          icon={Building2}
          actions={
            <Button size="sm" variant="outline">
              Editar
            </Button>
          }
        >
          Organização Exemplo
        </SettingsGroup>
        <SettingsGroup title="Zona de perigo" icon={ShieldAlert} tone="danger">
          <Button variant="destructive">Excluir organização</Button>
        </SettingsGroup>
      </Sample>
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="settings-row" className="divide-line divide-y p-0">
          <SettingsRow
            icon={<NameAvatar name="Bruno Modelo" />}
            title={
              <>
                Bruno Modelo <Badge variant="secondary">Membro</Badge>
              </>
            }
            details={['bruno@example.com']}
          >
            <Button variant="outline">Editar</Button>
          </SettingsRow>
          <SettingsRow
            icon={<Bell aria-hidden="true" className="text-ink-tertiary size-4" />}
            title="Resumo semanal"
            details={['Toda segunda de manhã.']}
          />
        </Sample>
        <Sample of="row-menu">
          <RowMenu
            busy={false}
            name="Bruno Modelo"
            label="Remover da organização"
            icon={Trash2}
            onSelect={() => undefined}
          />
        </Sample>
      </div>
      <Sample of="copy-field">
        <div className="max-w-xl space-y-3">
          <CopyField label="Endereço do convite" value="https://example.com/convite" />
          <KeptCheckbox label="Guardei em um lugar seguro" onChange={() => undefined} />
        </div>
      </Sample>
      <Sample of="catalog-ui">
        <div className="max-w-xl space-y-4">
          <PreferenceRows />
        </div>
      </Sample>
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="sign-in-notice">
          <SignInNotice />
        </Sample>
        <Sample of="settings-shell">
          <p className="text-body text-ink-muted mb-3">
            Ocupa a janela toda, por isso não cabe em uma amostra. O índice desta página segue o
            mesmo desenho.
          </p>
          <Button asChild variant="outline">
            <Link href="/settings">Ver no app</Link>
          </Button>
        </Sample>
      </div>
    </Section>
  );
}
