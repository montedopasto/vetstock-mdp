# VetStock • Monte do Pasto
Demonstração de um portal de gestão de medicamentos, em português, para computador e telemóvel. Sem dependências de produção, contas, telemetria ou chamadas externas. Dados de exemplo e alterações guardados apenas no navegador. **Não introduzir dados reais nesta versão.**

## Executar
Numa pasta servida por HTTP (por exemplo, `python3 -m http.server 8000`), abrir `index.html`. Para testar a lógica: `node --test model.test.mjs`.

## Fluxos disponíveis
Stock por lote e local, entradas, saídas, histórico pesquisável, referências de faturas, alertas de validade, reposição por limiar e estimativa de cobertura de 30 dias. Pesquisa e registo rápido com mais e menos por linha. O stock de inventário inclui lotes caducados. Uma saída de um lote caducado só pode ser registada com motivo administrativo. Não dá indicações clínicas, não emite faturas e não substitui o portal em produção.

## Importação
Em *Importar histórico*, descarregar os modelos e testar primeiro apenas com dados sintéticos. O CSV de movimentos aceita vírgula ou ponto e vírgula, datas ISO ou dia/mês/ano, e referências de fatura opcionais. A pré-validação não grava. Bloqueia linhas sem campos essenciais, conflitos no ID, inconsistência de validades e stock final negativo. O segundo CSV é um inventário oficial à mesma data; a importação só fica disponível se o stock coincidir por medicamento, lote e local.

Para uma migração, use uma exportação com IDs originais e confirme a correspondência entre catálogo, movimentos, documentos, lotes, validades e locais. Não preencha lacunas por estimativa.

Antes da migração real: criar ambiente privado com autenticação corporativa, permissões e base de dados; proteger cópias e anexos; verificar intervalos de datas, totais, integridade das referências e níveis de stock; fazer ensaio, validar com a equipa e só depois efetuar a transição. O código pode ir para GitHub; exportações, anexos, credenciais e dados reais não.

### Planeamento e faturas

- **Compras**: o stock físico inclui o caducado. As sugestões usam só stock em validade confirmada, com mínimos partilhados configurados pelo administrador. As estimativas dependem de registos suficientes de consumo (saídas administrativas não contam).
- **Validades** e **Revisão** são vistas de conferência; não corrigem nem registam movimentos.
- **Faturas → Ler fatura em PDF** extrai texto localmente para um rascunho. É preciso confirmar a fatura e, separadamente, cada entrada. Um PDF que seja apenas imagem requer texto obtido por OCR ou preenchimento manual. Não há envio automático do ficheiro.
- Leitor PDF.js 6.5.438, distribuição legacy, Apache-2.0: [licença](vendor/pdfjs/LICENSE). Os módulos são servidos comprimidos e abertos localmente só quando necessários. [Versão oficial](https://github.com/mozilla/pdf.js/releases/tag/v6.5.438).
