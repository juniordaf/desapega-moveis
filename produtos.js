/*
  CADASTRO MANUAL DOS MÓVEIS
  Para adicionar um móvel, copie um objeto e altere os campos.
  Para excluir, remova o objeto ou use disponivel: false.
*/
const produtos = [
  {
    id: 1,
    nome: "Balcão de Cozinha com Tampo",
    categoria: "Cozinha",
    preco: 350.00,
    descricao: "Balcão com acabamento amadeirado e tampo preto. Consulte pelo WhatsApp os detalhes de conservação e disponibilidade.",
    dimensoes: "120,1 cm (largura) × 53,3 cm (profundidade) × 92,8 cm (altura)",
    imagem: "imagens/balcao-cozinha-frente.jpeg",
    imagens: [
      { src: "imagens/balcao-cozinha-frente.jpeg", legenda: "Foto real — vista externa" },
      { src: "imagens/balcao-cozinha-interior.jpeg", legenda: "Foto real — interior do balcão" },
      { src: "imagens/balcao-cozinha-ilustracao.png", legenda: "Imagem ilustrativa do modelo" },
      { src: "imagens/balcao-cozinha-dimensoes.png", legenda: "Desenho com dimensões informadas" }
    ],
    disponivel: true
  }
];
