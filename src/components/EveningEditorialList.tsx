const eveningItems = [
  {
    number: "01",
    title: "Effortlessly elegant",
    body: "Guests come in as strangers and quickly bond over magic happening right in front of them and all around them. As word spreads that there's a magician present, the room finds its pulse.",
  },
  {
    number: "02",
    title: "No one is put on the spot",
    body: "Each guest gets a moment that feels made just for them, laughing, gasping, and sometimes cheering as a card changes or a thought is read. Everyone is at ease in the care of a magician host.",
  },
  {
    number: "03",
    title: "No stage required",
    body: "After dinner, the lights dim and your living room, terrace, or private dining room becomes an intimate theater. Things will float, thoughts will be read, and your biggest skeptic will need another drink.",
  },
  {
    number: "04",
    title: "Nothing for you to manage",
    body: "One call plans it, your proposal arrives the same day, and W-9 or COI paperwork comes back just as fast. I arrive early and move with your evening when dinner runs late or the toasts run long. You'll be proud to have me among your guests.",
  },
  {
    number: "05",
    title: "Worth it by morning",
    body: "Your phone starts lighting up. Guests call and text about the moment they still can't explain, and the evening you planned becomes the one everyone credits you for.",
  },
];

const EveningEditorialList = () => (
  <ol className="wr-evening-list" role="list" aria-labelledby="wr-reasons-heading">
    {eveningItems.map((item) => (
      <li key={item.number} className="wr-evening-item">
        <p className="wr-evening-number">{item.number}</p>
        <h3 className="wr-evening-headline">{item.title}</h3>
        <p className="wr-evening-body">{item.body}</p>
      </li>
    ))}
  </ol>
);

export default EveningEditorialList;
