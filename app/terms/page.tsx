export default function TermsOfServicePage() {
   return (
      <main className="section">
         <div className="container">
            <div className="section__header">
               <div className="eyebrow">Legal</div>
               <h1 className="section-title">Terms of Service</h1>
               <p className="section-lead">Last updated: 2025-12-22</p>
            </div>

            <div className="legal">
               <p>
                  By accessing or using TYCN, you agree to these terms. If you do not agree, do not
                  use the product.
               </p>

               <div>
                  <h2>Use of the product</h2>
                  <ul>
                     <li>You are responsible for actions taken from your account.</li>
                     <li>
                        You must comply with applicable laws and may not use the service for
                        unlawful activity.
                     </li>
                  </ul>
               </div>

               <div>
                  <h2>Trading risk</h2>
                  <p>
                     Trading is risky and may result in loss of funds. The product is provided for
                     informational and execution assistance only and does not constitute investment
                     advice.
                  </p>
               </div>

               <div>
                  <h2>Account security</h2>
                  <p>
                     You are responsible for safeguarding your credentials and connected wallet
                     devices. TYCN never asks for seed phrases or private keys.
                  </p>
               </div>

               <div>
                  <h2>Contact</h2>
                  <p>
                     Questions about these terms can be sent to{' '}
                     <a href="mailto:support@tycn.com">support@tycn.com</a>.
                  </p>
               </div>
            </div>
         </div>
      </main>
   );
}
