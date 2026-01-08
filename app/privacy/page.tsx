export default function PrivacyPolicyPage() {
   return (
      <main className="section">
         <div className="container">
            <div className="section__header">
               <div className="eyebrow">Legal</div>
               <h1 className="section-title">Privacy Policy</h1>
               <p className="section-lead">Last updated: 2025-12-22</p>
            </div>

            <div className="legal">
               <p>
                  This policy describes what information TYCN collects and how it is used when you
                  access the product.
               </p>

               <div>
                  <h2>Information you provide</h2>
                  <ul>
                     <li>Account identifiers such as email address (for authentication).</li>
                     <li>Wallet public addresses and related metadata from connected sessions.</li>
                     <li>Trading configuration and preferences you choose to save.</li>
                  </ul>
               </div>

               <div>
                  <h2>How we use information</h2>
                  <ul>
                     <li>Provide core functionality (auth, trading, and account settings).</li>
                     <li>Protect the service and investigate abuse (security and operational logging).</li>
                     <li>Respond to support requests.</li>
                  </ul>
               </div>

               <div>
                  <h2>Security</h2>
                  <p>
                     TYCN does not store seed phrases or private keys. Wallet authentication relies
                     on on-chain signatures, and you remain responsible for safeguarding your device
                     and account credentials.
                  </p>
               </div>

               <div>
                  <h2>Contact</h2>
                  <p>
                     For privacy questions, contact{' '}
                     <a href="mailto:support@tycn.com">support@tycn.com</a>.
                  </p>
               </div>
            </div>
         </div>
      </main>
   );
}
