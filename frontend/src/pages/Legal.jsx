import { Link } from 'react-router-dom';

// Termos de Uso e Política de Privacidade (LGPD) do Meu Caminho de Luz.
// Texto em linguagem simples, coerente com o produto em beta: sem CNPJ,
// endereço ou promessas inventadas. Pagamentos ainda não estão ativos;
// a regra de reembolso abaixo vale a partir da abertura das vendas.
const CONTACT_EMAIL = 'fox.tail.cons@gmail.com';
const UPDATED_AT = '18 de dezembro de 2026';

function Section({ title, children }) {
  return (
    <section style={{
      background: 'var(--card)', border: '1px solid var(--border)',
      borderRadius: 16, padding: 18, marginBottom: 16
    }}>
      <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 10px' }}>{title}</h2>
      <div style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text)' }}>{children}</div>
    </section>
  );
}

function P({ children }) {
  return <p style={{ margin: '0 0 10px' }}>{children}</p>;
}

export function Terms() {
  return (
    <div style={{ padding: '0 16px 100px', maxWidth: 640, margin: '0 auto' }} className="fade-in">
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '24px 0 4px' }}>Termos de Uso</h1>
      <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 18px' }}>
        Meu Caminho de Luz · Atualizado em {UPDATED_AT}
      </p>

      <Section title="1. O que é o app">
        <P>
          O Meu Caminho de Luz é um aplicativo de leitura bíblica gamificada:
          devocional diário, lições, missões, Bíblia para ler online e offline,
          favoritos, histórico de leitura e estudos. Ele está em fase de testes
          (beta) e recursos podem mudar, entrar ou sair durante essa fase.
        </P>
        <P>
          O conteúdo é de apoio ao estudo e à prática da fé. Ele não substitui
          aconselhamento pastoral, médico, psicológico ou jurídico, e não promete
          resultados espirituais, de saúde ou financeiros.
        </P>
      </Section>

      <Section title="2. Sua conta">
        <P>
          Para usar o app você cria uma conta com nome, e-mail e senha. Você é
          responsável por manter sua senha em sigilo e pelo uso feito com a sua
          conta. Avise a gente pelo e-mail de contato se suspeitar de acesso
          indevido.
        </P>
        <P>
          Você pode excluir sua conta a qualquer momento no Perfil, em
          “Excluir minha conta”. A exclusão apaga sua conta e os dados associados
          (progresso, favoritos, histórico e reflexões) e não pode ser desfeita.
        </P>
      </Section>

      <Section title="3. Uso aceitável">
        <P>
          Use o app para o seu estudo pessoal. Não é permitido tentar invadir
          contas de outras pessoas, burlar limites técnicos, automatizar acessos
          em massa, nem usar o app para enviar spam ou conteúdo ofensivo nas
          áreas de comunidade e feedback.
        </P>
      </Section>

      <Section title="4. Conteúdo bíblico e de terceiros">
        <P>
          Os textos bíblicos exibidos vêm das traduções indicadas na própria tela
          de leitura (por exemplo, ONBV — Open Nova Bíblia Viva no download
          offline). Os devocionais seguem a tradição Almeida; reflexões e
          orações são textos originais do projeto. Vídeos e materiais de
          terceiros pertencem aos seus respectivos autores e são indicados como
          fonte quando exibidos.
        </P>
      </Section>

      <Section title="5. Plano pago (Premium) e reembolso">
        <P>
          <strong>As vendas ainda não estão abertas.</strong> Preços e recursos
          pagos exibidos no app são planejados e só valem a partir da abertura
          oficial das vendas, com o valor final confirmado na tela de pagamento
          antes de você pagar qualquer coisa. Nada é cobrado sem a sua
          confirmação no meio de pagamento.
        </P>
        <P>
          Quando as vendas abrirem, valerá o seguinte: você pode desistir de uma
          compra feita online em até <strong>7 dias corridos</strong> após a
          confirmação do pagamento, com reembolso integral pelo mesmo meio
          utilizado (Pix, cartão ou plataforma de pagamento, conforme o canal da
          compra). Assinaturas podem ser canceladas a qualquer momento; o acesso
          pago continua até o fim do período já pago, sem renovação depois do
          cancelamento. Para pedir reembolso ou cancelar, use o canal onde a
          compra foi feita ou fale com a gente pelo e-mail de contato.
        </P>
      </Section>

      <Section title="6. Disponibilidade">
        <P>
          Trabalhamos para manter o app no ar, mas ele pode ficar indisponível
          por manutenção, falhas de provedores ou da sua conexão. O conteúdo
          baixado para leitura offline fica guardado no seu aparelho e pode ser
          removido por você a qualquer momento na tela da Bíblia.
        </P>
      </Section>

      <Section title="7. Contato">
        <P>
          Dúvidas sobre estes termos: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          Veja também a <Link to="/privacidade">Política de Privacidade</Link>.
        </P>
      </Section>
    </div>
  );
}

export function Privacy() {
  return (
    <div style={{ padding: '0 16px 100px', maxWidth: 640, margin: '0 auto' }} className="fade-in">
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '24px 0 4px' }}>Política de Privacidade</h1>
      <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 18px' }}>
        Meu Caminho de Luz · Atualizado em {UPDATED_AT}
      </p>

      <Section title="1. Quais dados a gente guarda">
        <P><strong>Conta:</strong> nome, e-mail e senha (guardada somente como hash, nunca em texto puro).</P>
        <P>
          <strong>Uso do app:</strong> progresso e XP, ofensiva (streak), lições e
          devocionais concluídos, capítulos lidos, minutos de leitura, missões,
          versículos favoritos, histórico de capítulos abertos (“Continuar
          lendo”), reflexões escritas nos estudos e mensagens de feedback que
          você enviar.
        </P>
        <P>
          <strong>Segurança:</strong> data e IP do último login, usados para
          detectar acesso estranho e te avisar por e-mail.
        </P>
        <P>
          <strong>Notificações (só se você ativar):</strong> o endereço de
          entrega de notificação do seu aparelho (assinatura Web Push gerada
          pelo navegador) e o horário de lembrete escolhido, para avisar da
          lição do dia. Não guardamos localização. Você desliga quando quiser
          no Perfil, e a assinatura é apagada; excluir a conta apaga também
          todas as assinaturas.
        </P>
        <P>
          <strong>No seu aparelho:</strong> a Bíblia baixada para leitura offline,
          preferências (tema, tradução, lembretes) e dados de sessão ficam no
          armazenamento local do navegador/app. Você pode remover o download
          offline na tela da Bíblia e limpar os dados do site no navegador.
        </P>
      </Section>

      <Section title="2. Para que usamos">
        <P>
          Para fazer o app funcionar: manter sua conta, sincronizar seu progresso
          entre acessos, mostrar métricas, favoritos e histórico, enviar e-mails
          essenciais (redefinição de senha e alerta de login estranho) e responder
          ao seu feedback. Não vendemos seus dados e não usamos seu conteúdo
          pessoal para publicidade.
        </P>
      </Section>

      <Section title="3. Com quem os dados são compartilhados">
        <P>
          Apenas com os serviços necessários para operar o app: hospedagem do
          servidor e do banco de dados, envio de e-mail, o serviço de entrega
          de notificações do seu navegador/aparelho (quando você ativa o
          lembrete) e as APIs de texto bíblico consultadas na leitura online. Se e quando as vendas abrirem,
          dados de pagamento serão tratados pelo meio de pagamento escolhido
          (por exemplo Pix, cartão ou plataforma de checkout); o app não guarda
          número de cartão.
        </P>
      </Section>

      <Section title="4. Seus direitos (LGPD)">
        <P>
          Você pode pedir acesso, correção e exclusão dos seus dados. A exclusão
          da conta pode ser feita por você mesmo no Perfil, em “Excluir minha
          conta”, e apaga a conta e os dados associados. Para outros pedidos,
          fale com a gente pelo e-mail de contato; respondemos no prazo da lei.
        </P>
      </Section>

      <Section title="5. Retenção e segurança">
        <P>
          Guardamos seus dados enquanto sua conta existir. Senhas são armazenadas
          com hash, o acesso às rotas da conta exige autenticação e aplicamos
          limites de tentativas de login. Nenhum sistema é 100% seguro; se algo
          acontecer com seus dados, avisaremos você e a autoridade competente
          quando a lei exigir.
        </P>
      </Section>

      <Section title="6. Crianças">
        <P>
          O app é pensado para uso geral de leitura. Contas de menores devem ser
          criadas e acompanhadas pelos responsáveis.
        </P>
      </Section>

      <Section title="7. Contato">
        <P>
          Privacidade e dados pessoais: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          Veja também os <Link to="/termos">Termos de Uso</Link>.
        </P>
      </Section>
    </div>
  );
}
