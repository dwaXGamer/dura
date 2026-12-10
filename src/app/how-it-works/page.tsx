export const metadata = { title: "How it works" };

export default function How() {
  return (
    <div className="wrap section">
      <div className="page-head"><div><span className="eyebrow">Guide</span><h1>How Dura works</h1><p>A direct line between the people who grow and the people who buy.</p></div></div>
      <div className="two-col">
        <div className="stack">
          <div className="card pad">
            <h2>Buying</h2>
            <ol>
              <li>Search the market or browse by category and province.</li>
              <li>Add what you need to your cart. Bigger quantities can unlock bulk prices. If you buy from several suppliers, each gets their own order.</li>
              <li>For each supplier, choose delivery or collection, then cash, EcoCash or bank transfer.</li>
              <li>The supplier has 48 hours to accept. If delivery costs extra, they quote a fee and you approve it first. Otherwise the order is cancelled and nothing is owed.</li>
              <li>Pay the supplier. For EcoCash or bank, their details show on your order once they accept, and you can add your payment reference.</li>
              <li>When the goods arrive, check them and tap <strong>I received it</strong>, then leave a review. If something is wrong, report a problem and our team decides.</li>
            </ol>
          </div>
          <div className="card pad">
            <h2>Selling</h2>
            <ol>
              <li>Open a shop from your account (or tick "I also want to sell" when you sign up). Our team approves new shops, usually within a day. You can keep buying with the same account.</li>
              <li>Add products with clear photos, a price per unit, bulk prices if you like, and how many you have. Set your delivery options and EcoCash or bank details in shop settings.</li>
              <li>You get an SMS or WhatsApp alert for each new order. Accept it within 48 hours, add a delivery fee if needed, and keep the buyer updated: packed, on the way, delivered.</li>
              <li>Mark the order paid when the money arrives. Delivered orders complete automatically after 7 days if the buyer does not confirm.</li>
              <li>Stock goes down automatically when someone orders, and back up if an order is cancelled before it leaves.</li>
            </ol>
          </div>
        </div>
        <div className="card pad" id="safety">
          <h2>Trading safely</h2>
          <ul>
            <li>Keep conversations in Dura messages so there is a record.</li>
            <li>Prefer paying on delivery or collection. For EcoCash or bank, only pay the details shown on your order page.</li>
            <li>Check livestock, produce and machinery before paying.</li>
            <li>Only confirm "received" once you have your goods.</li>
            <li>If an order goes wrong, use <strong>Report a problem</strong> on the order page. It stops the order closing automatically and our team decides.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
