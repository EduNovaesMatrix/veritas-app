import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Heart,
  Settings,
  Sun,
  Moon,
  Sparkles,
  Cloud,
  CloudOff,
  Plus,
  Trash2,
  CheckCircle2,
  Lock,
  LogOut,
  Users,
  Image as ImageIcon,
  Share2,
  HandHeart,
  Copy,
  Check,
  Phone,
  MessageCircle,
  Instagram,
  ExternalLink
} from 'lucide-react';
import { db } from './firebase';
import {
  doc,
  onSnapshot,
  setDoc,
  collection,
  addDoc,
  deleteDoc,
  query,
  orderBy
} from 'firebase/firestore';

const DEFAULT_PROMPT = `Você é um assistente de estudos bíblicos e devocionais comprometido estritamente com a fé cristã evangélica histórica (66 livros do cânon protestante).

REGRAS INEGOCIÁVEIS:
1. TRADUÇÃO BÍBLICA: Utilize EXCLUSIVAMENTE a versão solicitada pelo usuário (NTLH ou NVI). Não invente versículos.
2. NÃO REPETIÇÃO ANUAL (365 DIAS): Nunca repita passagens bíblicas ou abordagens já geradas nos últimos 365 dias.
3. ESTRUTURA FIXA EM 5 BLOCOS:
   - TÍTULO: Um título curto, profundo e edificante.
   - VERSÍCULO CHAVE: O texto bíblico exato na versão escolhida com a referência (Livro Capítulo:Versículo).
   - CONTEXTO: Explicação histórica, cultural e teológica da passagem (1 parágrafo claro).
   - APLICAÇÃO PRÁTICA: Como viver essa verdade hoje na família, no trabalho e na caminhada com Deus (2 parágrafos práticos).
   - ORAÇÃO DO DIA: Uma oração pessoal e reverente alinhada ao texto (1 parágrafo).

Responda APENAS em formato JSON válido, sem blocos de código markdown, com exatamente estas chaves:
{
  "title": "...",
  "verse": "...",
  "reference": "...",
  "context": "...",
  "application": "...",
  "prayer": "..."
}`;

const INITIAL_DEVOTIONAL = {
  theme: 'Fé (Hoje)',
  version: 'NTLH',
  readTime: 'Leitura ~10 min',
  title: 'A Verdade que Liberta o Coração',
  verse:
    '“Se vocês continuarem a obedecer aos meus ensinamentos, serão, de fato, meus discípulos e conhecerão a verdade, e a verdade os libertará.”',
  reference: 'João 8:31-32 (NTLH)',
  context:
    'Jesus conversou no pátio do Templo em Jerusalém durante a Festa dos Tabernáculos com um grupo de judeus que havia começado a crer em suas palavras, mas que ainda carregava o orgulho de sua descendência religiosa e não percebeu a escravidão espiritual causada pelo pecado.',
  application:
    'Conhecer a verdade bíblica não é apenas acumular informações teológicas, mas permanecer continuamente nos ensinamentos de Cristo. Quando a Palavra governa nossas decisões diárias, somos libertos do medo, da ansiedade e das pressões deste mundo.\n\nHoje, reserve um momento para submeter suas preocupações à vontade de Deus, escolhendo obedecer ao que Ele já revelou nas Escrituras.',
  prayer:
    'Senhor Deus, obrigado pela Tua Palavra que ilumina o meu caminho. Ajuda-me a permanecer firme nos ensinamentos de Jesus e a experimentar a verdadeira liberdade que vem de Ti. Em nome de Jesus, amém.'
};

const QUICK_THEMES = [
  'Fé',
  'Família',
  'Medo',
  'Tristeza',
  'Finanças',
  'Saúde',
  'Promessas',
  'Casamento',
  'Filhos',
  'Ansiedade',
  'Perdão',
  'Sabedoria'
];

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState('devocional');
  const [bibleVersion, setBibleVersion] = useState('NTLH');
  const [customTheme, setCustomTheme] = useState('');
  const [devotional, setDevotional] = useState(INITIAL_DEVOTIONAL);
  const [loading, setLoading] = useState(false);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [pixCopied, setPixCopied] = useState(false);
  const [prayingConfirmed, setPrayingConfirmed] = useState(false);

  // Configurações Globais na Nuvem (com seus dados oficiais já preenchidos)
  const [settings, setSettings] = useState({
    apiKey: '',
    masterPassword: '1234',
    systemPrompt: DEFAULT_PROMPT,
    billingActive: false,
    annualPrice: '29,90',
    pixKey: 'toctocdaalegria@gmail.com',
    pixName: 'Eduardo Rodrigues de Novaes — TOC TOC da Alegria',
    volunteerPhone: '(11) 99292-7033',
    instagramHandle: '@toctocdaalegria'
  });

  // Painel Mestre
  const [logoClicks, setLogoClicks] = useState(0);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [isMasterOpen, setIsMasterOpen] = useState(false);

  // Mural TOC TOC da Alegria & Usuários
  const [photos, setPhotos] = useState([]);
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userRegistered, setUserRegistered] = useState(false);

  // Sincronização em tempo real com Firestore
  useEffect(() => {
    const settingsRef = doc(db, 'veritas_settings', 'global');
    const unsubSettings = onSnapshot(
      settingsRef,
      (snapshot) => {
        setCloudConnected(true);
        if (snapshot.exists()) {
          const data = snapshot.data();
          setSettings((prev) => ({
            ...prev,
            ...data,
            pixKey: data.pixKey || 'toctocdaalegria@gmail.com',
            volunteerPhone: data.volunteerPhone || '(11) 99292-7033',
            instagramHandle: data.instagramHandle || '@toctocdaalegria'
          }));
        }
      },
      (error) => {
        console.error('Erro ao conectar Firestore:', error);
        setCloudConnected(false);
      }
    );

    const photosQuery = query(
      collection(db, 'veritas_photos'),
      orderBy('createdAt', 'desc')
    );
    const unsubPhotos = onSnapshot(photosQuery, (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setPhotos(list);
    });

    const usersQuery = query(
      collection(db, 'veritas_users'),
      orderBy('createdAt', 'desc')
    );
    const unsubUsers = onSnapshot(usersQuery, (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setRegisteredUsers(list);
    });

    const savedUser = localStorage.getItem('veritas_user');
    if (savedUser) {
      const parsed = JSON.parse(savedUser);
      setUserName(parsed.name || '');
      setUserEmail(parsed.email || '');
      setUserRegistered(true);
    }

    return () => {
      unsubSettings();
      unsubPhotos();
      unsubUsers();
    };
  }, []);

  // Salvar configurações na nuvem
  const saveGlobalSettings = async (updatedFields) => {
    const nextSettings = { ...settings, ...updatedFields };
    setSettings(nextSettings);
    try {
      await setDoc(doc(db, 'veritas_settings', 'global'), nextSettings, {
        merge: true
      });
      setCloudConnected(true);
    } catch (err) {
      console.error('Erro ao salvar na nuvem:', err);
      alert('Erro ao salvar na nuvem. Verifique as regras do Firestore.');
    }
  };

  // Gatilho secreto de 5 cliques no brasão
  const handleLogoClick = () => {
    const next = logoClicks + 1;
    if (next >= 5) {
      setLogoClicks(0);
      setShowPasswordModal(true);
    } else {
      setLogoClicks(next);
    }
  };

  const handleMasterLogin = (e) => {
    e.preventDefault();
    if (passwordInput === (settings.masterPassword || '1234')) {
      setIsMasterOpen(true);
      setShowPasswordModal(false);
      setPasswordInput('');
    } else {
      alert('Senha incorreta.');
    }
  };

  // Geração de Devocional via Gemini 2.5 Flash
  const generateDevotional = async (selectedTopic) => {
    const cleanKey = (settings.apiKey || '').trim();
    if (!cleanKey) {
      alert(
        'Nenhuma Chave API configurada. Abra o Painel Mestre (5 cliques no brasão) e cole sua chave do Google AI Studio.'
      );
      return;
    }

    setLoading(true);
    try {
      const promptText = `${
        settings.systemPrompt || DEFAULT_PROMPT
      }\n\nTema solicitado: "${selectedTopic}".\nVersão bíblica obrigatória: ${bibleVersion}.`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${cleanKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: {
              temperature: 0.7,
              responseMimeType: 'application/json'
            }
          })
        }
      );

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        console.error('Erro detalhado da API Gemini:', errData);
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleanedJson = rawText
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();
      const parsed = JSON.parse(cleanedJson);

      setDevotional({
        theme: `${selectedTopic.toUpperCase()} • ${bibleVersion}`,
        version: bibleVersion,
        readTime: 'LEITURA ~10 MIN',
        title: parsed.title || `Reflexão sobre ${selectedTopic}`,
        verse: parsed.verse || '',
        reference: parsed.reference || '',
        context: parsed.context || '',
        application: parsed.application || '',
        prayer: parsed.prayer || ''
      });
    } catch (error) {
      console.error('Falha ao gerar devocional:', error);
      alert(
        'Não foi possível gerar o devocional. Verifique se a chave da API está correta no Painel Mestre ou sua conexão.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Upload de Foto no Mural
  const handleAddPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const maxWidth = 800;
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.75);

        try {
          await addDoc(collection(db, 'veritas_photos'), {
            imageUrl: compressedDataUrl,
            caption: newPhotoCaption.trim() || 'TOC TOC da Alegria',
            createdAt: new Date().toISOString()
          });
          setNewPhotoCaption('');
        } catch (err) {
          console.error('Erro ao enviar foto:', err);
          alert('Erro ao salvar foto na nuvem.');
        }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleDeletePhoto = async (id) => {
    try {
      await deleteDoc(doc(db, 'veritas_photos', id));
    } catch (err) {
      console.error('Erro ao excluir foto:', err);
    }
  };

  const handleRegisterUser = async (e) => {
    e.preventDefault();
    if (!userName.trim() || !userEmail.trim()) return;
    try {
      await addDoc(collection(db, 'veritas_users'), {
        name: userName.trim(),
        email: userEmail.trim(),
        createdAt: new Date().toISOString()
      });
      localStorage.setItem(
        'veritas_user',
        JSON.stringify({ name: userName.trim(), email: userEmail.trim() })
      );
      setUserRegistered(true);
      alert('Cadastro salvo com sucesso!');
    } catch (err) {
      console.error('Erro ao cadastrar usuário:', err);
    }
  };

  const handleShareWhatsApp = () => {
    const text = `*${devotional.title}*\n\n${devotional.verse} — _${devotional.reference}_\n\n*Aplicação:*\n${devotional.application}\n\n*Oração:*\n${devotional.prayer}\n\n_Enviado pelo App Veritas_`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleCopyPix = () => {
    const keyToCopy = settings.pixKey || 'toctocdaalegria@gmail.com';
    navigator.clipboard.writeText(keyToCopy);
    setPixCopied(true);
    setTimeout(() => setPixCopied(false), 3000);
  };

  const handleOpenVolunteerWhatsApp = () => {
    const rawPhone = settings.volunteerPhone || '11992927033';
    const digits = rawPhone.replace(/\D/g, '');
    const phoneWithCountry = digits.startsWith('55') ? digits : `55${digits}`;
    const msg =
      'Olá Eduardo! Conheci o projeto TOC TOC da Alegria pelo aplicativo Veritas e gostaria de saber como posso ser voluntário.';
    window.open(
      `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(msg)}`,
      '_blank'
    );
  };

  const instagramClean = (settings.instagramHandle || '@toctocdaalegria')
    .replace('@', '')
    .trim();

  const bgMain = darkMode
    ? 'bg-[#181512] text-[#F3ECE1]'
    : 'bg-[#F5EFE6] text-[#2C2219]';
  const cardBg = darkMode
    ? 'bg-[#221D18] border-[#3A3026]'
    : 'bg-[#FAF6F0] border-[#E2D6C5]';
  const subCardBg = darkMode
    ? 'bg-[#2A241E] border-[#3F352B]'
    : 'bg-[#F1E8DB] border-[#DFD2C0]';
  const inputBg = darkMode
    ? 'bg-[#181512] border-[#3F352B] text-[#F3ECE1]'
    : 'bg-white border-[#D6C7B2] text-[#2C2219]';
  const primaryBtn = 'bg-[#4A3520] hover:bg-[#382717] text-[#FAF6F0]';

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-300 ${bgMain}`}>
      {/* Cabeçalho com Brasão Leão */}
      <header className="max-w-3xl w-full mx-auto px-4 pt-6 pb-4">
        <div className="flex items-center justify-between">
          <div
            onClick={handleLogoClick}
            className="flex items-center gap-3 cursor-pointer select-none"
            title="Veritas"
          >
            <img
              src="/brasao-leao.png"
              alt="Brasão Veritas"
              className="w-12 h-12 rounded-full object-cover border-2 border-[#C5A059] shadow-md bg-[#1F1A14]"
            />
            <div>
              <h1 className="text-2xl font-serif font-bold tracking-wider">
                VERITAS
              </h1>
              <p className="text-xs italic opacity-75">
                “Conhecereis a verdade e a verdade vos libertará”
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isMasterOpen && (
              <button
                onClick={() => setIsMasterOpen(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-red-800 text-white hover:bg-red-700"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair do Painel
              </button>
            )}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`p-2.5 rounded-full border ${cardBg} shadow-sm`}
              aria-label="Alternar tema"
            >
              {darkMode ? (
                <Sun className="w-5 h-5 text-[#C5A059]" />
              ) : (
                <Moon className="w-5 h-5 text-[#4A3520]" />
              )}
            </button>
          </div>
        </div>

        {/* Navegação */}
        {!isMasterOpen && (
          <nav className="grid grid-cols-3 gap-2 mt-6 border-b border-[#D8CBB8] dark:border-[#3A3026] pb-2">
            <button
              onClick={() => setActiveTab('devocional')}
              className={`flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-lg transition ${
                activeTab === 'devocional'
                  ? 'bg-[#4A3520] text-[#FAF6F0]'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              Devocional
            </button>
            <button
              onClick={() => setActiveTab('projeto')}
              className={`flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-lg transition ${
                activeTab === 'projeto'
                  ? 'bg-[#4A3520] text-[#FAF6F0]'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Heart className="w-4 h-4" />
              Contribua / Projeto
            </button>
            <button
              onClick={() => setActiveTab('perfil')}
              className={`flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-lg transition ${
                activeTab === 'perfil'
                  ? 'bg-[#4A3520] text-[#FAF6F0]'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Settings className="w-4 h-4" />
              Perfil e Ajustes
            </button>
          </nav>
        )}
      </header>

      {/* Modal de Senha do Painel Mestre */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={handleMasterLogin}
            className={`max-w-sm w-full p-6 rounded-2xl border ${cardBg} shadow-xl space-y-4`}
          >
            <div className="flex items-center gap-2 text-[#C5A059]">
              <Lock className="w-5 h-5" />
              <h2 className="font-serif font-bold text-lg">Acesso Mestre</h2>
            </div>
            <input
              type="password"
              placeholder="Digite a senha mestre"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className={`w-full px-4 py-2.5 rounded-xl border ${inputBg}`}
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="px-4 py-2 text-sm rounded-xl opacity-75"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={`px-5 py-2 text-sm font-medium rounded-xl ${primaryBtn}`}
              >
                Entrar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Conteúdo Principal */}
      <main className="max-w-3xl w-full mx-auto px-4 flex-1 pb-12 space-y-6">
        {/* PAINEL MESTRE */}
        {isMasterOpen ? (
          <div className="space-y-6">
            <div className={`p-6 rounded-2xl border ${cardBg} space-y-5`}>
              <div className="flex items-center justify-between border-b border-[#D8CBB8] pb-3">
                <h2 className="font-serif text-xl font-bold">
                  Painel Mestre — Eduardo
                </h2>
                <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-800/20 text-emerald-700 dark:text-emerald-400 font-medium">
                  Sincronização Global
                </span>
              </div>

              {/* Cobrança e Senha */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-sm">
                      Sistema de Cobrança Anual
                    </h3>
                    <p className="text-xs opacity-75">
                      Ative quando quiser começar a cobrar anuidade após 3 dias
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.billingActive}
                    onChange={(e) =>
                      saveGlobalSettings({ billingActive: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#4A3520]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Valor da Anuidade (R$)
                    </label>
                    <input
                      type="text"
                      value={settings.annualPrice}
                      onChange={(e) =>
                        setSettings({ ...settings, annualPrice: e.target.value })
                      }
                      onBlur={(e) =>
                        saveGlobalSettings({ annualPrice: e.target.value })
                      }
                      className={`w-full px-3.5 py-2 rounded-xl border ${inputBg}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Alterar Senha Mestre
                    </label>
                    <input
                      type="text"
                      value={settings.masterPassword}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          masterPassword: e.target.value
                        })
                      }
                      onBlur={(e) =>
                        saveGlobalSettings({ masterPassword: e.target.value })
                      }
                      className={`w-full px-3.5 py-2 rounded-xl border ${inputBg}`}
                    />
                  </div>
                </div>

                {/* Celular Voluntários, PIX & Instagram */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Celular / WhatsApp (Voluntários)
                    </label>
                    <input
                      type="text"
                      value={settings.volunteerPhone || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          volunteerPhone: e.target.value
                        })
                      }
                      onBlur={(e) =>
                        saveGlobalSettings({ volunteerPhone: e.target.value })
                      }
                      className={`w-full px-3.5 py-2 rounded-xl border ${inputBg}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Chave PIX (Contribuições)
                    </label>
                    <input
                      type="text"
                      value={settings.pixKey || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, pixKey: e.target.value })
                      }
                      onBlur={(e) =>
                        saveGlobalSettings({ pixKey: e.target.value })
                      }
                      className={`w-full px-3.5 py-2 rounded-xl border ${inputBg}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Instagram do Projeto
                    </label>
                    <input
                      type="text"
                      value={settings.instagramHandle || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          instagramHandle: e.target.value
                        })
                      }
                      onBlur={(e) =>
                        saveGlobalSettings({ instagramHandle: e.target.value })
                      }
                      className={`w-full px-3.5 py-2 rounded-xl border ${inputBg}`}
                    />
                  </div>
                </div>

                {/* Lista de Usuários */}
                <div className="pt-2">
                  <p className="text-xs font-bold uppercase tracking-wider opacity-75 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    Usuários Cadastrados na Nuvem ( {registeredUsers.length} )
                  </p>
                  {registeredUsers.length === 0 ? (
                    <p className="text-xs italic opacity-60 mt-1">
                      Nenhum usuário cadastrado ainda.
                    </p>
                  ) : (
                    <div className="mt-2 max-h-36 overflow-y-auto space-y-1.5">
                      {registeredUsers.map((u) => (
                        <div
                          key={u.id}
                          className={`text-xs px-3 py-2 rounded-lg border ${subCardBg} flex justify-between`}
                        >
                          <span className="font-medium">{u.name}</span>
                          <span className="opacity-75">{u.email}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Fotos do Mural */}
            <div className={`p-6 rounded-2xl border ${cardBg} space-y-4`}>
              <div>
                <h3 className="font-serif font-bold text-base">
                  Fotos do Mural TOC TOC da Alegria (Nuvem)
                </h3>
                <p className="text-xs opacity-75">
                  As fotos enviadas aqui aparecem automaticamente no celular de
                  todos os usuários.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="Legenda para a próxima foto (opcional)"
                  value={newPhotoCaption}
                  onChange={(e) => setNewPhotoCaption(e.target.value)}
                  className={`flex-1 px-3.5 py-2 rounded-xl border text-sm ${inputBg}`}
                />
                <label
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-medium cursor-pointer ${primaryBtn}`}
                >
                  <Plus className="w-4 h-4" />
                  Adicionar foto
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAddPhoto}
                    className="hidden"
                  />
                </label>
              </div>

              {photos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                  {photos.map((photo) => (
                    <div
                      key={photo.id}
                      className={`relative rounded-xl overflow-hidden border ${subCardBg}`}
                    >
                      <img
                        src={photo.imageUrl}
                        alt={photo.caption}
                        className="w-full h-28 object-cover"
                      />
                      <div className="p-2 flex items-center justify-between gap-1">
                        <span className="text-xs truncate">{photo.caption}</span>
                        <button
                          onClick={() => handleDeletePhoto(photo.id)}
                          className="text-red-600 hover:text-red-800 p-1"
                          title="Remover foto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Chave Gemini API & Prompt */}
            <div className={`p-6 rounded-2xl border ${cardBg} space-y-4`}>
              <h3 className="font-serif font-bold text-base">
                Chave Gemini API & Prompt Teológico Mestre
              </h3>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  API Chave do Google AI Studio
                </label>
                <input
                  type="password"
                  placeholder="Cole sua chave AIzaSy..."
                  value={settings.apiKey || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, apiKey: e.target.value })
                  }
                  onBlur={(e) =>
                    saveGlobalSettings({ apiKey: e.target.value.trim() })
                  }
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${inputBg}`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Prompt Mestre (Regras da IA)
                </label>
                <textarea
                  rows={8}
                  value={settings.systemPrompt || DEFAULT_PROMPT}
                  onChange={(e) =>
                    setSettings({ ...settings, systemPrompt: e.target.value })
                  }
                  onBlur={(e) =>
                    saveGlobalSettings({ systemPrompt: e.target.value })
                  }
                  className={`w-full p-3.5 rounded-xl border text-xs font-mono leading-relaxed ${inputBg}`}
                />
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* ABA DEVOCIONAL */}
            {activeTab === 'devocional' && (
              <>
                <section className={`p-5 rounded-2xl border ${cardBg} space-y-5`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      onClick={() => generateDevotional('Palavra do Dia')}
                      disabled={loading}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium shadow-sm transition ${primaryBtn} disabled:opacity-50`}
                    >
                      <Sparkles className="w-4 h-4 text-[#C5A059]" />
                      Palavra do Dia
                    </button>

                    <div className="flex items-center gap-2 text-xs">
                      <span className="opacity-75">Bíblia:</span>
                      <div className={`inline-flex rounded-lg p-1 border ${subCardBg}`}>
                        {['NTLH', 'NVI'].map((ver) => (
                          <button
                            key={ver}
                            onClick={() => setBibleVersion(ver)}
                            className={`px-3 py-1 rounded-md font-bold transition ${
                              bibleVersion === ver
                                ? 'bg-[#4A3520] text-[#FAF6F0]'
                                : 'opacity-70'
                            }`}
                          >
                            {ver}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Temas Rápidos */}
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider opacity-70 mb-2.5">
                      Temas Rápidos
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {QUICK_THEMES.map((theme) => (
                        <button
                          key={theme}
                          onClick={() => generateDevotional(theme)}
                          disabled={loading}
                          className={`py-2 px-3 rounded-xl border text-xs font-medium transition hover:border-[#4A3520] ${subCardBg} disabled:opacity-50`}
                        >
                          {theme}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Tema Exclusivo */}
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider opacity-70 mb-2">
                      Tema Exclusivo (1 Geração Livre por Dia)
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Ex: Paciência no lar, Salmo 23, Vencer o desânimo..."
                        value={customTheme}
                        onChange={(e) => setCustomTheme(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && customTheme.trim()) {
                            generateDevotional(customTheme.trim());
                          }
                        }}
                        className={`flex-1 px-4 py-2.5 rounded-xl border text-sm ${inputBg}`}
                      />
                      <button
                        onClick={() =>
                          customTheme.trim() &&
                          generateDevotional(customTheme.trim())
                        }
                        disabled={loading || !customTheme.trim()}
                        className={`px-5 py-2.5 rounded-xl text-sm font-medium ${primaryBtn} disabled:opacity-50`}
                      >
                        Estudar
                      </button>
                    </div>
                  </div>
                </section>

                {/* Exibição do Estudo Devocional */}
                <article className={`p-6 sm:p-8 rounded-2xl border ${cardBg} shadow-sm`}>
                  {loading ? (
                    <div className="py-16 text-center space-y-3">
                      <Sparkles className="w-8 h-8 mx-auto text-[#C5A059] animate-pulse" />
                      <p className="text-sm italic opacity-80">
                        Preparando seu devocional na Palavra ({bibleVersion})...
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="border-b border-[#D8CBB8] dark:border-[#3A3026] pb-4">
                        <p className="text-[11px] font-bold uppercase tracking-widest opacity-70">
                          {devotional.theme} • {devotional.readTime}
                        </p>
                        <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-1">
                          {devotional.title}
                        </h2>
                      </div>

                      <blockquote
                        className={`p-5 rounded-xl border-l-4 border-[#C5A059] ${subCardBg} italic font-serif text-base sm:text-lg leading-relaxed`}
                      >
                        {devotional.verse} —{' '}
                        <span className="not-italic font-semibold text-sm">
                          {devotional.reference}
                        </span>
                      </blockquote>

                      <div className="space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#8C6239]">
                          Contexto
                        </h3>
                        <p className="text-sm sm:text-base leading-relaxed opacity-90 whitespace-pre-line">
                          {devotional.context}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#8C6239]">
                          Aplicação Prática
                        </h3>
                        <p className="text-sm sm:text-base leading-relaxed opacity-90 whitespace-pre-line">
                          {devotional.application}
                        </p>
                      </div>

                      <div className={`p-5 rounded-xl border ${subCardBg} space-y-2`}>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#8C6239]">
                          Oração do Dia
                        </h3>
                        <p className="text-sm sm:text-base italic leading-relaxed opacity-95">
                          {devotional.prayer}
                        </p>
                      </div>

                      <div className="pt-2 flex justify-end">
                        <button
                          onClick={handleShareWhatsApp}
                          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium ${primaryBtn}`}
                        >
                          <Share2 className="w-4 h-4" />
                          Compartilhar no WhatsApp
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              </>
            )}

            {/* ABA CONTRIBUA / PROJETO */}
            {activeTab === 'projeto' && (
              <div className="space-y-6">
                {/* 1. Apresentação Oficial do Projeto */}
                <section className={`p-6 sm:p-8 rounded-2xl border ${cardBg} space-y-5`}>
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
                    <div className="flex flex-col sm:flex-row items-center gap-5">
                      <img
                        src="/logo-toctoc.PNG"
                        alt="Logo TOC TOC da Alegria"
                        className="w-28 h-28 rounded-2xl object-contain bg-white p-2 border border-[#E2D6C5] shadow-md shrink-0"
                      />
                      <div className="space-y-2 text-center sm:text-left">
                        <span className="inline-block text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-[#C5A059]/20 text-[#8C6239] dark:text-[#C5A059]">
                          Conheça Nossa História
                        </span>
                        <h2 className="font-serif text-2xl sm:text-3xl font-bold">
                          Projeto TOC TOC da Alegria
                        </h2>
                        <p className="text-xs sm:text-sm italic opacity-80">
                          Idealizado por Eduardo Rodrigues de Novaes
                        </p>
                      </div>
                    </div>

                    <a
                      href={`https://instagram.com/${instagramClean}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium border ${subCardBg} hover:border-[#4A3520] transition shrink-0`}
                    >
                      <Instagram className="w-4 h-4 text-[#8C6239]" />
                      <span>{settings.instagramHandle || '@toctocdaalegria'}</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                    </a>
                  </div>

                  <div className="space-y-3.5 text-sm sm:text-base leading-relaxed opacity-90 border-t border-[#D8CBB8] dark:border-[#3A3026] pt-5">
                    <p>
                      Meu nome é <strong>Eduardo Rodrigues de Novaes</strong> e
                      sou idealizador do projeto{' '}
                      <strong>TOC TOC da Alegria</strong>.
                    </p>
                    <p>
                      O projeto nasceu do desejo de compartilhar o amor de Deus
                      com crianças através da alegria, da contação de histórias
                      e do evangelismo criativo.
                    </p>
                    <p>
                      Durante um período da minha vida morei em{' '}
                      <strong>Campos do Jordão</strong>, onde fui membro da
                      igreja da cidade e anfitrião de célula em minha casa.
                      Atualmente moro em <strong>Olímpia</strong>, onde sirvo
                      como líder do ministério infantil da igreja da qual faço
                      parte e também ministro treinamentos de evangelismo com
                      ênfase no trabalho com crianças.
                    </p>
                    <p>
                      Ao longo dos anos, tive a oportunidade de atuar em{' '}
                      <strong>
                        creches, hospitais, igrejas, abrigos e ações
                        evangelísticas
                      </strong>
                      , utilizando histórias como ferramenta para comunicar
                      princípios bíblicos de maneira simples e acessível.
                    </p>
                    <p>
                      Foi nesse contato direto com as crianças que nasceram as
                      histórias que compõem esta obra. Muitas delas foram
                      contadas, ajustadas e aperfeiçoadas a partir das reações,
                      dúvidas e experiências vividas pelas próprias crianças.
                    </p>
                    <p>
                      O propósito do <strong>TOC TOC da Alegria</strong> é
                      oferecer recursos que ajudem crianças a compreenderem
                      valores cristãos através de situações próximas da sua
                      realidade, fortalecendo sua fé, seu desenvolvimento
                      emocional e seu relacionamento com Deus.
                    </p>
                  </div>

                  <blockquote
                    className={`p-4 rounded-xl border-l-4 border-[#C5A059] ${subCardBg} italic font-serif text-sm sm:text-base`}
                  >
                    “Acredito que toda criança merece ouvir histórias que
                    inspirem esperança, transmitam amor e apontem para os
                    ensinamentos de Cristo.”
                  </blockquote>
                </section>

                {/* 2. As 3 Formas de Participar e Apoiar */}
                <section className={`p-6 sm:p-8 rounded-2xl border ${cardBg} space-y-5`}>
                  <div>
                    <h3 className="font-serif text-xl sm:text-2xl font-bold">
                      3 Formas de Caminhar Conosco
                    </h3>
                    <p className="text-xs sm:text-sm opacity-80 mt-1">
                      Escolha como você deseja abençoar o projeto TOC TOC da
                      Alegria e alcançar mais crianças:
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Forma 1: Orando */}
                    <div
                      className={`p-5 rounded-2xl border ${subCardBg} flex flex-col justify-between space-y-4`}
                    >
                      <div className="space-y-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8C6239] dark:text-[#C5A059]">
                          <HandHeart className="w-4 h-4" />
                          1. Orando
                        </span>
                        <h4 className="font-serif font-bold text-base">
                          Interceda pelo Projeto
                        </h4>
                        <p className="text-xs leading-relaxed opacity-85">
                          Ore pelas visitas em creches, hospitais e abrigos,
                          pelas crianças alcançadas e pela equipe que leva a
                          Palavra com alegria.
                        </p>
                      </div>
                      <button
                        onClick={() => setPrayingConfirmed(true)}
                        className={`w-full py-2.5 px-3 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition ${
                          prayingConfirmed
                            ? 'bg-emerald-800 text-white'
                            : primaryBtn
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {prayingConfirmed
                          ? 'Amém! Obrigado por orar'
                          : 'Vou orar pelo projeto'}
                      </button>
                    </div>

                    {/* Forma 2: Voluntário (com Celular/WhatsApp) */}
                    <div
                      className={`p-5 rounded-2xl border ${subCardBg} flex flex-col justify-between space-y-4`}
                    >
                      <div className="space-y-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8C6239] dark:text-[#C5A059]">
                          <Users className="w-4 h-4" />
                          2. Voluntário
                        </span>
                        <h4 className="font-serif font-bold text-base">
                          Sirva com Seus Dons
                        </h4>
                        <p className="text-xs leading-relaxed opacity-85">
                          Participe das ações evangelísticas, contação de
                          histórias e visitas presenciais. Fale diretamente
                          comigo pelo celular:
                        </p>
                        <p className="text-xs font-bold flex items-center gap-1.5 pt-1">
                          <Phone className="w-3.5 h-3.5 text-[#8C6239]" />
                          {settings.volunteerPhone || '(11) 99292-7033'}
                        </p>
                      </div>

                      <button
                        onClick={handleOpenVolunteerWhatsApp}
                        className={`w-full py-2.5 px-3 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 ${primaryBtn}`}
                      >
                        <MessageCircle className="w-4 h-4" />
                        Chamar no WhatsApp
                      </button>
                    </div>

                    {/* Forma 3: Contribuindo */}
                    <div
                      className={`p-5 rounded-2xl border ${subCardBg} flex flex-col justify-between space-y-4`}
                    >
                      <div className="space-y-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8C6239] dark:text-[#C5A059]">
                          <Heart className="w-4 h-4" />
                          3. Contribuindo
                        </span>
                        <h4 className="font-serif font-bold text-base">
                          Apoie Financeiramente
                        </h4>
                        <p className="text-xs leading-relaxed opacity-85">
                          Sua oferta ajuda a produzir materiais, livros,
                          recursos lúdicos e ações sociais para as crianças.
                        </p>
                        <div className="pt-1 space-y-0.5">
                          <p className="text-[10px] uppercase font-bold opacity-70">
                            Chave PIX (E-mail):
                          </p>
                          <p className="text-xs font-mono font-bold break-all select-all">
                            {settings.pixKey || 'toctocdaalegria@gmail.com'}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={handleCopyPix}
                        className={`w-full py-2.5 px-3 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 ${primaryBtn}`}
                      >
                        {pixCopied ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            Chave PIX Copiada!
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            Copiar Chave PIX
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {settings.billingActive && (
                    <div className={`p-4 rounded-xl border ${subCardBg} space-y-1`}>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#8C6239]">
                        Assinatura Mantenedora Veritas
                      </p>
                      <p className="text-sm">
                        Você também apoia o projeto mantendo sua assinatura
                        anual por <strong>R$ {settings.annualPrice} / ano</strong>.
                      </p>
                    </div>
                  )}
                </section>

                {/* 3. Mural de Fotos */}
                <section className={`p-6 sm:p-8 rounded-2xl border ${cardBg} space-y-4`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ImageIcon className="w-5 h-5 text-[#C5A059]" />
                      <h3 className="font-serif text-xl font-bold">
                        Mural TOC TOC da Alegria
                      </h3>
                    </div>
                    <a
                      href={`https://instagram.com/${instagramClean}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-[#8C6239] hover:underline"
                    >
                      Siga {settings.instagramHandle || '@toctocdaalegria'}
                    </a>
                  </div>

                  {photos.length === 0 ? (
                    <p className="text-sm italic opacity-75">
                      Em breve publicaremos aqui fotos das nossas visitas,
                      contação de histórias e ações evangelísticas.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {photos.map((photo) => (
                        <div
                          key={photo.id}
                          className={`rounded-xl overflow-hidden border ${subCardBg}`}
                        >
                          <img
                            src={photo.imageUrl}
                            alt={photo.caption}
                            className="w-full h-52 object-cover"
                          />
                          <p className="p-3 text-xs font-medium">
                            {photo.caption}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* ABA PERFIL E AJUSTES */}
            {activeTab === 'perfil' && (
              <section className={`p-6 rounded-2xl border ${cardBg} space-y-5`}>
                <h2 className="font-serif text-xl font-bold">
                  Perfil do Leitor
                </h2>
                <p className="text-sm opacity-80">
                  Cadastre seu nome e e-mail para manter seu histórico sincronizado
                  e receber novidades do Veritas.
                </p>

                <form onSubmit={handleRegisterUser} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Seu Nome
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Eduardo Novaes"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      className={`w-full px-4 py-2.5 rounded-xl border text-sm ${inputBg}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Seu E-mail
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="seuemail@exemplo.com"
                      value={userEmail}
                      onChange={(e) => setUserEmail(e.target.value)}
                      className={`w-full px-4 py-2.5 rounded-xl border text-sm ${inputBg}`}
                    />
                  </div>
                  <button
                    type="submit"
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium ${primaryBtn}`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {userRegistered ? 'Atualizar Cadastro' : 'Salvar Cadastro'}
                  </button>
                </form>
              </section>
            )}
          </>
        )}
      </main>

      {/* Rodapé com Versão e Status da Nuvem */}
      <footer className="py-4 text-center text-xs opacity-75 border-t border-[#D8CBB8] dark:border-[#3A3026]">
        <div className="inline-flex items-center gap-2">
          <span>Veritas v1.2.5</span>
          <span>•</span>
          {cloudConnected ? (
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
              <Cloud className="w-3.5 h-3.5" />
              Nuvem Ativa
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
              <CloudOff className="w-3.5 h-3.5" />
              Conectando...
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}