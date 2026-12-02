#!/usr/bin/env python3
"""Gera o Guia de Instalação do plugin Vetorizar IA v3.0 (popup criado por codigo) para CorelDRAW 2026."""

from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import os

OUT_DIR = "/home/z/my-project/download/VetorizarIA_CorelDRAW2026"
OUT_PATH = os.path.join(OUT_DIR, "Guia_Instalacao.docx")

doc = Document()

style = doc.styles['Normal']
style.font.name = 'Calibri'
style.font.size = Pt(11)

for section in doc.sections:
    section.top_margin = Cm(2.0)
    section.bottom_margin = Cm(2.0)
    section.left_margin = Cm(2.2)
    section.right_margin = Cm(2.2)


def set_para_spacing(p, before=4, after=4, line=1.3):
    pf = p.paragraph_format
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    pf.line_spacing = line


def add_heading(text, level=1, page_break=False):
    reset_numbering()
    h = doc.add_heading(text, level=level)
    for run in h.runs:
        run.font.color.rgb = RGBColor(0x0B, 0x53, 0x9E) if level == 1 else RGBColor(0x18, 0x70, 0xC0)
    set_para_spacing(h, before=14, after=8, line=1.2)
    if page_break:
        h.paragraph_format.page_break_before = True
    return h


def add_body(text, bold=False, italic=False):
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.bold = bold
    run.italic = italic
    set_para_spacing(p)
    return p


def add_bullet(text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.6)
    p.paragraph_format.first_line_indent = Cm(-0.4)
    run = p.add_run("•  " + text)
    set_para_spacing(p, before=2, after=2)
    return p


# Contador global reiniciado a cada heading
_num_counter = {'n': 0}

def add_number(text):
    _num_counter['n'] += 1
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.7)
    p.paragraph_format.first_line_indent = Cm(-0.5)
    run = p.add_run(f"{_num_counter['n']}.  {text}")
    set_para_spacing(p, before=2, after=2)
    return p


def reset_numbering():
    _num_counter['n'] = 0


def add_code(text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.5)
    p.paragraph_format.right_indent = Cm(0.5)
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.15
    run = p.add_run(text)
    run.font.name = 'Consolas'
    run.font.size = Pt(9.5)
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), 'F2F2F2')
    p._p.get_or_add_pPr().append(shd)
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement('w:pBdr')
    for border in ['top', 'left', 'bottom', 'right']:
        b = OxmlElement(f'w:{border}')
        b.set(qn('w:val'), 'single')
        b.set(qn('w:sz'), '4')
        b.set(qn('w:color'), 'D0D0D0')
        pBdr.append(b)
    pPr.append(pBdr)
    return p


def add_note(label, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(6)
    run_label = p.add_run(label + "  ")
    run_label.bold = True
    run_label.font.color.rgb = RGBColor(0xB8, 0x86, 0x00)
    run_label.font.size = Pt(10)
    run_text = p.add_run(text)
    run_text.font.size = Pt(10)
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), 'FFF8E1')
    p._p.get_or_add_pPr().append(shd)
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement('w:pBdr')
    for border in ['top', 'left', 'bottom', 'right']:
        b = OxmlElement(f'w:{border}')
        b.set(qn('w:val'), 'single')
        b.set(qn('w:sz'), '4')
        b.set(qn('w:color'), 'FFC107')
        pBdr.append(b)
    pPr.append(pBdr)
    return p


# CAPA
title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
title.paragraph_format.space_before = Pt(120)
run = title.add_run("Vetorizar IA")
run.bold = True
run.font.size = Pt(36)
run.font.color.rgb = RGBColor(0x0B, 0x53, 0x9E)

subtitle = doc.add_paragraph()
subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
subtitle.paragraph_format.space_before = Pt(8)
run = subtitle.add_run("Plugin para CorelDRAW Graphics Suite 2026 (v27.0)")
run.font.size = Pt(18)
run.font.color.rgb = RGBColor(0x55, 0x55, 0x55)

desc = doc.add_paragraph()
desc.alignment = WD_ALIGN_PARAGRAPH.CENTER
desc.paragraph_format.space_before = Pt(40)
run = desc.add_run(
    "Vetoriza imagens geradas por IA em alta resolucao, "
    "separa os elementos por cor em camadas proprias "
    "e agrupa blocos vizinhos em grupos individuais."
)
run.font.size = Pt(12)
run.italic = True
run.font.color.rgb = RGBColor(0x66, 0x66, 0x66)

info = doc.add_paragraph()
info.alignment = WD_ALIGN_PARAGRAPH.CENTER
info.paragraph_format.space_before = Pt(180)
for line in ["Versao 3.0 - Popup criado por codigo (sem .frm)", "Compativel: CorelDRAW Graphics Suite 2026 (v27.0)", "Tambem compativel: 2024 (v25.x) e 2025 (v26.x)", "Tipo: Macro VBA - 1 arquivo so (.bas)"]:
    r = info.add_run(line + "\n")
    r.font.size = Pt(10)
    r.font.color.rgb = RGBColor(0x77, 0x77, 0x77)

# INDICE
add_heading("Conteudo", level=1, page_break=True)
for item in [
    "0. LIMPEZA - se voce ja tentou instalar antes",
    "1. O que o plugin faz (popup dark theme)",
    "2. Requisitos e configuracao obrigatória",
    "3. Instalacao - 1 arquivo so (sem .frm)",
    "4. Como usar o popup",
    "5. Configuracoes explicadas",
    "6. Criar botao na barra de ferramentas",
    "7. Solucao de problemas",
    "8. Personalizacao e ajustes",
]:
    p = doc.add_paragraph()
    p.add_run(item)
    set_para_spacing(p, before=3, after=3)

# 0 - LIMPEZA (se ja tentou antes)
add_heading("0. LIMPEZA - se voce ja tentou instalar antes", level=1, page_break=True)
add_note("LEIA PRIMEIRO:", "Se voce ja importou o plugin antes e esta vendo varios "
         "modulos no Project Explorer (VetorizarIA, VetorizarIA1, VetorizarIA2, "
         "frmConfigVetor, ou um projeto \"Plugin (Sem titulo-1)\" com VetorizarIA "
         "dentro), e por isso que nada executa. O VBA nao sabe qual versao "
         "chamar ou esta chamando do projeto errado. Faca a limpeza abaixo "
         "ANTES de instalar a versao nova.")
add_heading("Passo a passo da limpeza", level=2)
add_number("Abra o CorelDRAW 2026.")
add_number("Pressione Alt+F11 para abrir o editor VBA.")
add_number("No painel esquerdo (Project Explorer), expanda todos os projetos "
           "clicando nos sinais de + ate ver todos os modulos.")
add_number("PRIMEIRO - limpe o projeto do documento (se existir):")
add_bullet("Procure por projetos chamados \"Plugin (Sem titulo-1)\", "
          "\"VBAProject (nome do arquivo.cdr)\" ou similar.")
add_bullet("Dentro desses, expanda \"Modulos\".")
add_bullet("Para cada modulo abaixo que aparecer, botao direito > Remover "
          "(Remove) > Nao (Nao exportar):")
add_bullet("    VetorizarIA")
add_bullet("    VetorizarIA1, VetorizarIA2 (se existirem)")
add_bullet("    VETORIZAR A (copia corrompida, se existir)")
add_bullet("    LimparLayersVazias (se aparecer como modulo separado)")
add_bullet("Expanda \"Formularios\" (Forms) e remova: frmConfigVetor, "
          "frmPopupVetor (se ja tentou v2.0 antes).")
add_number("SEGUNDO - limpe o GlobalMacros (se sujo):")
add_bullet("Expanda \"GlobalMacros (GlobalMacros)\" > Modulos.")
add_bullet("Remova qualquer VetorizarIA, frmPopupVetor ou similar que esteja la.")
add_number("TERCEIRO - remova projetos GMS externos (se existirem):")
add_bullet("Se houver um projeto separado no topo com nome \"VetorizarIA\" "
          "(nome do projeto, nao do modulo), botao direito nele > Remover Projeto.")
add_number("Apos remover tudo, va em Arquivo > Salvar GlobalMacros.")
add_number("Salve tambem o documento atual (Ctrl+S no CorelDRAW).")
add_number("Feche o editor VBA.")
add_number("Feche e reabra o CorelDRAW para garantir.")
add_body("Agora voce tem um ambiente limpo. Siga para a secao 3.")
add_note("COMO SABER SE LIMPOU TUDO:", "No Project Explorer voce deve ver apenas: "
         "GlobalMacros (com CalendarWizard, ConvertAllToCurves, etc. que ja vem "
         "de fabrica) e VBAPROJECT (Sem titulo-1) que e o documento atual - "
         " ambos SEM nenhum modulo VetorizarIA. NENHUM modulo chamado "
         "VetorizarIA deve aparecer em lugar nenhum.")
# 1
add_heading("1. O que o plugin faz (popup flutuante)", level=1, page_break=True)
add_body(
    "O Vetorizar IA v2.0 e uma macro para CorelDRAW 2026 que abre um POPUP "
    "FLUTUANTE sobre o CorelDRAW. Voce ajusta os parametros no popup, "
    "seleciona a imagem no documento, e clica no botao Vetorizar - tudo "
    "sem fechar o popup. Ele converte imagens bitmap (PNG, JPG, geradas "
    "por IA como Midjourney, DALL-E, Stable Diffusion) em vetores "
    "editaveis de alta qualidade e organiza o resultado automaticamente."
)
add_heading("Como funciona o popup", level=2)
add_bullet("Janela nao-modal: fica aberta por cima do CorelDRAW enquanto voce trabalha.")
add_bullet("Voce pode selecionar imagens, dar zoom, navegar entre paginas com o popup aberto.")
add_bullet("Os sliders atualizam os valores em tempo real - nao precisa confirmar.")
add_bullet("Botao \"VETORIZAR IMAGEM\" executa sobre a imagem selecionada no momento.")
add_bullet("Status no rodape do popup mostra o que esta acontecendo.")
add_bullet("Botao X (canto superior direito) fecha o popup.")
add_heading("Fluxo do plugin", level=2)
add_number("Clica no botao da barra de ferramentas (ou atalho).")
add_number("O popup abre no centro da tela com os parametros padrao.")
add_number("Ajuste os sliders conforme necessario (ou deixe os padroes).")
add_number("Selecione uma imagem bitmap gerada por IA no documento.")
add_number("Clique em VETORIZAR IMAGEM no popup.")
add_number("PowerTRACE vetoriza em modo Alta Qualidade.")
add_number("Cada faixa de cor vira uma camada (layer) propria no Object Manager.")
add_number("Dentro de cada camada, objetos vizinhos sao agrupados em blocos.")
add_number("O popup fica aberto - pode vetorizar outra imagem clicando de novo.")
add_heading("Resultado tipico", level=2)
add_bullet("Imagem original de 2048x2048 px com 50 mil cores vira vetor com 20-40 camadas, cada uma com 1-15 grupos de objetos.")
add_bullet("Cada grupo pode ser selecionado, movido ou editado independentemente.")
add_bullet("Compativel com corte a laser, plotter de recorte, separacao para impressao offset e stencil.")
# 2
add_heading("2. Requisitos e configuracao obrigatoria", level=1, page_break=True)
add_heading("Requisitos", level=2)
add_bullet("CorelDRAW Graphics Suite 2026 (v27.0) - qualquer edicao.")
add_bullet("Tambem compativel com 2024 (v25.x) e 2025 (v26.x).")
add_bullet("Windows 10 ou 11 (64 bits). VBA nao disponivel em Mac.")
add_bullet("Recursos do VBA habilitados na instalacao do CorelDRAW.")

add_heading("Configuracao obrigatoria - Habilitar acesso ao VBA Project", level=2)
add_body(
    "A v3.0 cria o popup por codigo. Para isso funcionar, voce PRECISA "
    "habilitar uma opcao de seguranca do VBA. Sem isso, o plugin nao "
    "funciona e aparece um erro."
)
add_number("No CorelDRAW: Ferramentas > Opcoes > Global > VBA.")
add_number("Clique no botao \"Opcoes de Seguranca...\" (Security Options).")
add_number("Va na aba \"Editores Confiaveis\" (Trusted Publishers).")
add_number("MARQUE a opcao: \"Confiar no acesso ao modelo de objeto do "
           "projeto VBA\" (Trust access to the VBA project object model).")
add_number("Clique OK em todas as janelas.")
add_number("Reinicie o CorelDRAW (feche e abra).")

add_note("SEM ISSO NAO FUNCIONA:", "Se voce pular esta configuracao, ao rodar "
         "VetorizarIA aparecera uma mensagem de erro sobre acesso ao VBA "
         "project. Volte e faca os passos acima.")

add_heading("Verificacao rapida", level=2)
add_body("Apos configurar, teste se o VBA funciona:")
add_number("Ferramentas > Macros > Executar Macro.")
add_number("Procure por GlobalMacros.VetorizarIA.Testar.")
add_number("Selecione e clique Executar.")
add_number("Deve aparecer uma mensagem \"OK! Vetorizar IA v3.0 funcionando.\"")
add_body("Se aparecer a mensagem, o VBA esta pronto. Va para a secao 3.")

# 3
add_heading("3. Instalacao - 1 arquivo so (sem .frm)", level=1, page_break=True)
add_body(
    "A v3.0 usa apenas 1 arquivo: VetorizarIA.bas. Nao ha mais arquivo "
    ".frm para importar. O popup e criado automaticamente por codigo "
    "na primeira vez que voce rodar a macro."
)

add_heading("Passo a passo", level=2)
add_number("Coloque o arquivo VetorizarIA.bas em qualquer pasta sua.")
add_number("Abra o CorelDRAW 2026.")
add_number("Pressione Alt+F11 para abrir o editor VBA.")
add_number("No painel esquerdo (Project Explorer), clique com o botao direito "
           "em \"GlobalMacros\" > Importar Arquivo (Import File).")
add_number("Selecione VetorizarIA.bas > Abrir.")
add_number("No Project Explorer voce deve ver:")
add_code("GlobalMacros (GlobalMacros)\n"
         "    |\n"
         "    +-- Modulos\n"
         "            VetorizarIA      <-- so isso, nada mais")
add_number("Arquivo > Salvar GlobalMacros.")
add_number("Feche o editor VBA.")

add_note("IMPORTANTE:", "NAO importe para \"Plugin (Sem titulo-1)\" ou "
         "\"VBAPROJECT\" - esses sao projetos do documento. Importe SEMPRE "
         "para \"GlobalMacros\". Se importar para o lugar errado, o botao da "
         "barra de ferramentas nao vai encontrar a macro.")

add_heading("Depois de importar - compile!", level=2)
add_body("Para garantir que nao ha erros de compilacao:")
add_number("No editor VBA (Alt+F11), va em Depurar (Debug) > Compilar "
           "GlobalMacros (Compile GlobalMacros).")
add_number("Se aparecer algum erro, o VBA vai mostrar a linha com problema.")
add_number("Se NAO aparecer nenhum erro, a compilacao passou. Feche o editor.")

add_heading("Teste final", level=2)
add_number("Ferramentas > Macros > Executar Macro.")
add_number("Procure GlobalMacros.VetorizarIA.Testar > Executar.")
add_number("Deve aparecer \"OK! Vetorizar IA v3.0 funcionando.\"")
add_number("Agora rode GlobalMacros.VetorizarIA.VetorizarIA > Executar.")
add_number("O popup dark theme abre no centro da tela.")

# 4
add_heading("4. Como usar o popup", level=1, page_break=True)
add_heading("Fluxo basico", level=2)
add_number("No CorelDRAW, importe a imagem gerada pela IA: Arquivo > Importar.")
add_number("Clique no botao da barra de ferramentas (ou use o atalho) para "
           "abrir o popup.")
add_number("O popup \"Vetorizar IA\" abre no centro da tela com dark theme.")
add_number("Ajuste os parametros usando os botoes [-] e [+] de cada linha.")
add_number("Marque/desmarque as opcoes clicando nos botoes [x]/[  ].")
add_number("Clique na imagem no CorelDRAW para seleciona-la.")
add_number("Clique no botao azul VETORIZAR IMAGEM no popup.")
add_number("Aguarde. O status no popup mostra \"Vetorizando...\".")
add_number("Ao final, o status muda para \"Concluido!\". Abra o Object Manager "
           "(Janela > Janelas de Encaixe > Gerenciador de Objetos) para ver "
           "as camadas criadas por cor.")

add_heading("Botoes do popup", level=2)
add_bullet("VETORIZAR IMAGEM (azul, grande): vetoriza a imagem selecionada e "
          "separa por cor + agrupa blocos.")
add_bullet("EXTRAIR ARTE: vetoriza forçando remocao de fundo e speckle alto "
          "para isolar o sujeito principal.")
add_bullet("SEPARAR FIGURAS: pega objetos ja vetorizados (sem trace) e "
          "separa em grupos por cor/contato.")

add_heading("Parametros (botoes [-] e [+])", level=2)
add_bullet("Suavidade (0-100): curvas mais suaves ou mais retas.")
add_bullet("Detalhe (0-100): precisao das bordas.")
add_bullet("Max. cores (2-256): limite de cores separadas em camadas.")
add_bullet("Speckle (1-50 px): remove manchas menores que este tamanho.")
add_bullet("Tol. cor (1-20%): mescla cores parecidas numa so camada.")
add_bullet("Tol. contato (0-10 mm): agrupa objetos a menos de X mm de distancia.")

add_heading("Dica para imagens da IA", level=2)
add_bullet("Maximo de cores: comece com 32 e aumente ate 64 se perdeu tons.")
add_bullet("Tolerancia de cor: 3-5% funciona bem para IA.")
add_bullet("Remover speckles: deixe ligado. IA gera muitos pontos isolados.")
add_bullet("Suavidade: 40-55 deixa curvas organicas. Para logos, use 20-30.")
# 5
add_heading("5. Configuracoes explicadas", level=1, page_break=True)
tbl = doc.add_table(rows=1, cols=3)
tbl.style = 'Light Grid Accent 1'
tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
hdr = tbl.rows[0].cells
hdr[0].text = "Controle"
hdr[1].text = "Faixa"
hdr[2].text = "O que faz"
for cell in hdr:
    for p in cell.paragraphs:
        for r in p.runs:
            r.bold = True
            r.font.size = Pt(10)

configs = [
    ("Suavidade", "0-100", "Controla a suavizacao das curvas Bezier. Valores altos geram curvas mais organicas; baixos preservam cantos vivos."),
    ("Detalhe", "0-100", "Precisao na deteccao de bordas. Alto = captura mais detalhes finos, gera mais nos no vetor."),
    ("Maximo de cores", "2-256", "Limite superior para a separacao. Cores acima deste numero sao mescladas para a vizinha mais proxima."),
    ("Tamanho max. pontos isolados", "1-50 px", "Manchas menores que este tamanho sao removidas antes do trace. Reduz ruido da IA."),
    ("Tolerancia de cor", "1-20 %", "Cores dentro desta faixa por canal RGB sao consideradas iguais e vao para a mesma camada."),
    ("Tolerancia de contato", "0-10 mm", "Objetos cujas bordas estao a menos de X mm uns dos outros sao agrupados no mesmo bloco."),
    ("Remover fundo", "On/Off", "Remove a cor de fundo (branco ou preto) antes de vetorizar. Evita uma camada gigante so de fundo."),
    ("Fundo Branco / Preto", "Toggle", "Define qual cor de fundo remover. Imagens de IA tipicamente usam fundo branco."),
    ("Remover pontos isolados", "On/Off", "Liga/desliga a limpeza de speckles."),
    ("Mesclar cores similares", "On/Off", "Aplica a tolerancia de cor para agrupar tons proximos em uma unica camada."),
    ("Agrupar blocos em contato", "On/Off", "Aplica o algoritmo de union-find para agrupar objetos vizinhos em grupos individuais."),
]

for nome, faixa, desc in configs:
    row = tbl.add_row().cells
    row[0].text = nome
    row[1].text = faixa
    row[2].text = desc
    for cell in row:
        for p in cell.paragraphs:
            for r in p.runs:
                r.font.size = Pt(9.5)

doc.add_paragraph()
add_heading("Presets recomendados", level=2)
add_body("Preset Ilustracao IA (default):")
add_code("Suavidade: 45    Detalhe: 55    Max.cores: 32\n"
         "Speckle: 4 px    Tol.cor: 4%    Tol.contato: 1.5 mm\n"
         "Remover fundo: Sim (branco)   Mesclar similar: Sim   Agrupar blocos: Sim")
add_body("Preset Logo / Icone (poucas cores, bordas vivas):")
add_code("Suavidade: 25    Detalhe: 75    Max.cores: 8\n"
         "Speckle: 6 px    Tol.cor: 3%    Tol.contato: 1.0 mm\n"
         "Remover fundo: Sim   Mesclar similar: Sim   Agrupar blocos: Sim")
add_body("Preset Pintura / Render artistico:")
add_code("Suavidade: 65    Detalhe: 45    Max.cores: 96\n"
         "Speckle: 2 px    Tol.cor: 6%    Tol.contato: 2.0 mm\n"
         "Remover fundo: Nao   Mesclar similar: Sim   Agrupar blocos: Sim")
# 6
add_heading("6. Criar botao na barra de ferramentas", level=1, page_break=True)
add_heading("6.1 Criar o botao", level=2)
add_number("No CorelDRAW: Ferramentas > Personalizar (Customization).")
add_number("No painel esquerdo, expanda \"Comandos\" > \"Macros\".")
add_number("Localize \"VetorizarIA.VetorizarIA\" na lista.")
add_number("Arraste o item para a barra de ferramentas onde deseja o botao "
           "(Barra de Propriedades, Barra Padrao, ou uma barra nova).")
add_heading("6.2 Personalizar icone e nome", level=2)
add_number("Com o painel Personalizar aberto, clique no botao que voce acabou "
           "de criar na barra.")
add_number("No painel direito, aba \"Aparencia\":")
add_bullet("Titulo do botao: \"Vetorizar IA\"")
add_bullet("Dica de ferramenta: \"Vetoriza imagem IA e separa por cor\"")
add_bullet("Icone: clique em \"Editar\" para desenhar um icone, ou use um dos "
          "icones padrao (sugestao: o icone de traco/lapis).")
add_heading("6.3 Atribuir atalho de teclado", level=2)
add_number("No painel Personalizar, va em \"Comandos\" > localize a macro.")
add_number("Clique em \"Atribuir atalho\" (Assign Shortcut).")
add_number("Pressione a combinacao desejada (ex.: Ctrl+Shift+V).")
add_number("Clique em Atribuir e depois OK.")
add_note("RECOMENDADO:", "Use Ctrl+Shift+V (nao conflita com o Colar Especial "
         "que e Ctrl+Shift+V em alguns contextos, mas funciona em desenho). "
         "Alternativa segura: Ctrl+Alt+V.")
# 7
add_heading("7. Solucao de problemas", level=1, page_break=True)

add_heading("Diagnostico rapido - por que nada executa", level=2)
add_body(
    "Se voce clica no botao e nada acontece (sem mensagem de erro, sem popup, "
    "sem nada), um destes 3 problemas esta acontecendo. Rode a macro "
    "Diagnosticar (veja abaixo) para identificar qual."
)
add_heading("Passo 1: rode a macro Diagnosticar", level=2)
add_number("No CorelDRAW: Ferramentas > Macros > Executar Macro (ou Alt+Shift+F11).")
add_number("Na lista, procure por \"VetorizarIA.Diagnosticar\" ou "
           "\"VetorizarIA.Testar\".")
add_number("Selecione e clique em Executar.")
add_number("Veja o resultado abaixo para saber o que fazer.")

add_heading("Cenario A: nem Testar nem Diagnosticar aparecem na lista", level=2)
add_body("O modulo nao esta carregado no projeto acessivel. Solucao:")
add_number("Alt+F11 para abrir o editor VBA.")
add_number("Olhe o Project Explorer (painel esquerdo).")
add_number("Voce deve ver o projeto GlobalMacros. Se NAO ve, e por isso que nada "
           "executa - o plugin foi importado para o projeto do documento "
           "(\"Plugin (Sem titulo-1)\") em vez de GlobalMacros.")
add_number("Siga a secao 0 (LIMPEZA) e depois a secao 3A para importar no lugar certo.")

add_heading("Cenario B: Testar aparece mas nao mostra a mensagem", level=2)
add_body("O VBA esta com seguranca bloqueando a execucao. Solucao:")
add_number("No CorelDRAW: Ferramentas > Opcoes > Global > VBA.")
add_number("Em \"Seguranca de Macro\" (Macro Security), escolha \"Media\" ou \"Baixa\".")
add_number("Se tiver opcao \"Fontes Confiaveis\" (Trusted Sources), adicione o "
           "caminho do arquivo GlobalMacros.gms la.")
add_number("Reinicie o CorelDRAW.")

add_heading("Cenario C: Testar funciona mas VetorizarIA nao abre popup", level=2)
add_body("O VBA esta rodando, mas o botao da barra de ferramentas esta apontando "
         "para o caminho errado. Solucao:")
add_number("Ferramentas > Personalizar > Comandos > Macros.")
add_number("Ache o botao do VetorizarIA na sua barra de ferramentas e clique nele "
           "(com o pain Personalizar aberto).")
add_number("No painel direito, veja o \"Comando associado\" ou \"Macro\". Deve "
           "estar como \"GlobalMacros.VetorizarIA.VetorizarIA\".")
add_number("Se estiver como \"Plugin.VetorizarIA.VetorizarIA\" ou algo parecido, "
           "esta errado. Delete o botao e crie um novo arrastando a macro "
           "GlobalMacros.VetorizarIA.VetorizarIA para a barra.")

add_note("CENARIO MAIS COMUM:", "Pelo que vi nos seus prints, o plugin esta no "
         "projeto \"Plugin (Sem titulo-1)\" que e o VBAProject do documento "
         "aberto. Voce importou para o projeto errado. Siga a secao 0 para "
         "limpar e a secao 3A para instalar no GlobalMacros.")

add_heading("Como identificar o GlobalMacros", level=2)
add_body(
    "No Project Editor (Alt+F11, painel esquerdo), GlobalMacros e o projeto "
    "que SEMPRE aparece, independente de qual documento esta aberto. Ele "
    "contem as macros de fabrica do CorelDRAW (CalendarWizard, "
    "ConvertAllToCurves, FileConverter, etc.)."
)
add_code("COMO DEVE ESTAR:\n"
         "GlobalMacros (GlobalMacros)        <- AQUI\n"
         "    Modulos\n"
         "        CalendarWizard              <- de fabrica\n"
         "        ColorChartCreator           <- de fabrica\n"
         "        ConvertAllToCurves          <- de fabrica\n"
         "        FileConverter               <- de fabrica\n"
         "        VetorizarIA                 <- SEU PLUGIN AQUI\n"
         "    Forms\n"
         "        frmPopupVetor               <- criado por codigo ao rodar\n"
         "\n"
         "VBAPROJECT (Nome do documento.cdr)  <- NAO mexer aqui\n"
         "    ThisDocument\n"
         "\n"
         "COMO ESTA NO SEU PC (errado):\n"
         "Plugin (Sem titulo-1)              <- AQUI esta o erro\n"
         "    Modulos\n"
         "        VetorizarIA\n"
         "        VETORIZAR A                  <- copia corrompida\n"
         "        LimparLayersVazias           <- copia corrompida\n"
         "GlobalMacros (GlobalMacros)         <- vazio ou sem o plugin")

add_heading("Erro: \"Nao executa nada\" ou nada acontece ao clicar no botao", level=2)
add_body("Causa mais provavel: existem modulos duplicados no Project Explorer "
         "ou o plugin esta no projeto do documento em vez de GlobalMacros. "
         "Solucao:")
add_number("Siga a secao 0 (LIMPEZA) deste guia para remover TODOS os modulos "
           "antigos - incluindo o que esta em \"Plugin (Sem titulo-1)\".")
add_number("Reinstale seguindo a secao 3 - IMPORTANTE: importe para "
           "GlobalMacros, nao para o projeto do documento.")
add_number("Confirme no Project Explorer que existe APENAS UM modulo VetorizarIA "
           "DENTRO de GlobalMacros.")
add_number("Va em Ferramentas > Macros > Executar Macro. Deve aparecer apenas "
           "uma entrada \"GlobalMacros.VetorizarIA.VetorizarIA\".")
add_number("Recrie o botao da barra de ferramentas (secao 6).")
add_heading("Erro: \"Erro de compilacao: Invalido fora de um procedimento\"", level=2)
add_body("Causa: ha codigo corrompido em algum modulo do projeto. Pode ser "
         "resto de importacoes antigas. Quando ha erro de compilacao, TODAS "
         "as macros param de funcionar. Solucao:")
add_number("Alt+F11 para abrir o editor VBA.")
add_number("Va em Depurar (Debug) > Compilar GlobalMacros.")
add_number("O VBA vai destacar a linha com erro.")
add_number("Se for em um modulo que voce nao reconhece (resto de importacao "
           "antiga), remova o modulo inteiro (botao direito > Remover).")
add_number("Repita Depurar > Compilar ate nao haver mais erros.")
add_number("Se for em VetorizarIA, remova e reimporte o .bas da v3.0.")
add_heading("Erro: acesso ao VBA project desabilitado", level=2)
add_body("Aparece a mensagem \"ERRO: Acesso ao modelo de objeto do VBA esta "
         "desabilitado\". O popup nao abre. Solucao:")
add_number("Ferramentas > Opcoes > Global > VBA > Opcoes de Seguranca.")
add_number("Aba Editores Confiaveis.")
add_number("Marque \"Confiar no acesso ao modelo de objeto do projeto VBA\".")
add_number("OK > OK > reinicie o CorelDRAW.")
add_heading("Erro: \"Nao e possivel encontrar o projeto ou biblioteca\"", level=2)
add_body("Causa: o CorelDRAW nao carregou o modulo. Solucao:")
add_number("Alt+F11 para abrir o editor VBA.")
add_number("No Project Explorer, verifique se VetorizarIA aparece em Modulos "
           "dentro de GlobalMacros.")
add_number("Se falta, repita a secao 3 (Importar Arquivo).")
add_number("Ferramentas > Referencias. Marque todas as referencias do CorelDRAW "
           "(Corel - CorelDRAW 27.0 Type Library, etc.).")
add_heading("Erro: \"Sub ou Function nao definido\"", level=2)
add_body("Causa: o modulo esta no projeto errado. Solucao:")
add_bullet("O modulo VetorizarIA precisa estar em GlobalMacros. Se importou para "
          "um documento especifico (Plugin/VBAPROJECT), mova para GlobalMacros.")
add_heading("Erro: \"Tipo definido pelo usuario nao definido\" em cdrBitmapShape", level=2)
add_body("Causa: falta a referencia a biblioteca de tipos do CorelDRAW. Solucao:")
add_number("No editor VBA: Ferramentas > Referencias.")
add_number("Marque \"Corel - CorelDRAW 27.0 Type Library\" (ou 25.0/26.0 se "
           "estiver em versao anterior).")
add_number("Marque tambem \"Corel - CorelDRAW 27.0 Object Model\".")
add_number("OK e teste novamente.")
add_heading("O formulario abre mas nada acontece ao clicar em Vetorizar", level=2)
add_bullet("Verifique se ha uma imagem bitmap selecionada (nao um grupo, nao "
          "um texto).")
add_bullet("Confirme no canto inferior direito do CorelDRAW que o tipo do objeto "
          "e \"Bitmap\" e nao \"Grupo\" ou \"Curva\".")
add_bullet("Tente com uma imagem pequena primeiro (512x512) para isolar o problema.")
add_heading("Vetorizacao muito lenta ou trava", level=2)
add_bullet("Reduza \"Maximo de cores\" para 16.")
add_bullet("Aumente \"Tamanho max. pontos isolados\" para 8-10 px (remove mais ruido).")
add_bullet("Para imagens 4K+, redimensione para 2048 px de largura antes.")
add_bullet("Feche outros aplicativos pesados durante o trace.")
add_heading("Resultado sem cor / todos os objetos pretos", level=2)
add_bullet("Desmarque \"Remover fundo\" se a imagem tem fundo colorido.")
add_bullet("Aumente \"Maximo de cores\" para 64 ou 128.")
add_bullet("Reduza \"Tolerancia de cor\" para 2%.")
add_heading("Muitas camadas (50+) foram criadas", level=2)
add_bullet("Aumente \"Tolerancia de cor\" para 6-8%.")
add_bullet("Reduza \"Maximo de cores\" para 24.")
add_bullet("Marque \"Mesclar cores similares\".")
add_heading("Blocos nao foram agrupados como esperado", level=2)
add_bullet("Aumente \"Tolerancia de contato\" para 3-5 mm.")
add_bullet("Confirme que \"Agrupar blocos em contato\" esta marcado.")
add_bullet("Lembre: o agrupamento e por bounding box, nao por toque real das "
          "curvas. Objetos com caixas delimitadoras proximas serao agrupados.")
# 8
add_heading("8. Personalizacao e ajustes", level=1, page_break=True)
add_heading("8.1 Mudar os valores padrao do formulario", level=2)
add_body("Edite o procedimento VetorizarIA() no modulo VetorizarIA.bas:")
add_code("'---- Configuracoes padrao ----\n"
         "cfgVetor.Suavidade = 45        ' altere aqui\n"
         "cfgVetor.Detalhe = 55\n"
         "cfgVetor.MaxCores = 32\n"
         "cfgVetor.RemoverFundo = True\n"
         "cfgVetor.TamanhoSpeckle = 4\n"
         "cfgVetor.TolCor = 0.04         ' 0.04 = 4%\n"
         "cfgVetor.TolContato = 1.5      ' em mm")
add_heading("8.2 Mudar o prefixo dos nomes das camadas", level=2)
add_body("No procedimento SepararPorCoresEObjetos(), localize:")
add_code("nomeLayer = \"Cor_\" & contadorLayer & \"_\" & NomeCorAmigavel(CStr(key))")
add_body("Altere \"Cor_\" para o prefixo desejado (ex.: \"VET_\" ou \"AI_\").")
add_heading("8.3 Desativar apenas o agrupamento de blocos", level=2)
add_body("No formulario, desmarque \"Agrupar blocos em contato\". As camadas "
         "por cor continuam sendo criadas, mas os objetos ficam soltos dentro "
         "de cada uma.")
add_heading("8.4 Rodar em modo silencioso (sem formulario)", level=2)
add_body("Crie uma nova macro no modulo que pula o formulario:")
add_code("Sub VetorizarIARapido()\n"
         "    cfgVetor.Suavidade = 45\n"
         "    cfgVetor.Detalhe = 55\n"
         "    cfgVetor.MaxCores = 32\n"
         "    cfgVetor.RemoverFundo = True\n"
         "    cfgVetor.CorFundoBranco = True\n"
         "    cfgVetor.RemoverSpeckle = True\n"
         "    cfgVetor.TamanhoSpeckle = 4\n"
         "    cfgVetor.TipoTrace = cdrTraceHighQualityImage\n"
         "    cfgVetor.MesclarSimilar = True\n"
         "    cfgVetor.TolCor = 0.04\n"
         "    cfgVetor.AgruparBlocos = True\n"
         "    cfgVetor.TolContato = 1.5\n"
         "    cfgVetor.Cancelado = False\n"
         "\n"
         "    If ActiveSelectionRange.Count = 0 Then\n"
         "        MsgBox \"Selecione uma imagem bitmap.\"\n"
         "        Exit Sub\n"
         "    End If\n"
         "    ProcessarImagem ActiveSelectionRange(1)\n"
         "End Sub")
add_heading("8.5 Limpar camadas vazias apos uso", level=2)
add_body("Apos rodar o plugin e fazer edicoes, algumas camadas podem ficar "
         "vazias. Rode a macro auxiliar:")
add_code("VetorizarIA.LimparLayersVazias")
add_body("Ela remove todas as camadas sem objetos (exceto \"Layer 1\").")

doc.add_paragraph()
end = doc.add_paragraph()
end.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = end.add_run("- Fim do Guia -")
r.italic = True
r.font.color.rgb = RGBColor(0x88, 0x88, 0x88)
r.font.size = Pt(9)

doc.save(OUT_PATH)
print(f"OK: {OUT_PATH}")
print(f"Tamanho: {os.path.getsize(OUT_PATH)} bytes")
