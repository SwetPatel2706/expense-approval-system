import { ArrowRight, BarChart3, Check, CheckCircle2, ChevronRight, FileCheck2, LockKeyhole, Menu, ScanLine, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import './LandingPage.css';

const capabilities = [
    { icon: FileCheck2, title: 'Automated workflows', text: 'Route every request through the right approval chain, automatically.' },
    { icon: BarChart3, title: 'Real-time visibility', text: 'See what is pending, approved, and impacting your bottom line.' },
    { icon: ShieldCheck, title: 'Access control', text: 'Role-based access, no self-approval, and an audit trail of every decision.' },
];

export default function LandingPage() {
    const [menuOpen, setMenuOpen] = useState(false);

    return (
        <div className="landing-page">
            <header className="landing-nav">
                <Link to="/" className="landing-brand" aria-label="Nexus home">
                    <span className="landing-brand-mark"><Sparkles size={17} /></span>
                    <span>Nexus</span>
                </Link>
                <nav id="landing-nav-menu" className={menuOpen ? 'landing-links landing-links--open' : 'landing-links'}>
                    <a href="#product" onClick={() => setMenuOpen(false)}>Product</a>
                    <a href="#features" onClick={() => setMenuOpen(false)}>Features</a>
                    <a href="#security" onClick={() => setMenuOpen(false)}>Enterprise</a>
                    <a href="#pricing" onClick={() => setMenuOpen(false)}>Pricing</a>
                </nav>
                <div className="landing-actions">
                    <Link className="landing-login" to="/login">Log in</Link>
                    <Link className="landing-button landing-button--small" to="/register">Get started <ArrowRight size={16} /></Link>
                    <button
                        type="button"
                        className="landing-menu"
                        onClick={() => setMenuOpen((value) => !value)}
                        aria-expanded={menuOpen}
                        aria-controls="landing-nav-menu"
                        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                    >
                        {menuOpen ? <X size={22} /> : <Menu size={22} />}
                    </button>
                </div>
            </header>

            <main>
                <section className="landing-hero" id="product">
                    <div className="hero-copy">
                        <div className="eyebrow"><span>✦</span> Two approvals, one clear trail</div>
                        <h1>Manage spend with <em>absolute precision.</em></h1>
                        <p>A workflow-driven approval system for your team. Submit expenses, review them in order, and always know where each one stands.</p>
                        <div className="hero-actions">
                            <Link className="landing-button" to="/register">Get started <ArrowRight size={18} /></Link>
                            <a className="landing-button landing-button--outline" href="#features">Explore the platform</a>
                        </div>
                        <div className="hero-proof"><CheckCircle2 size={17} /> No credit card required <span>·</span> <LockKeyhole size={16} /> Data kept separate per company</div>
                    </div>
                    <div className="hero-visual" aria-label="Nexus expense approval dashboard preview">
                        <div className="visual-glow" />
                        <div className="dashboard-window">
                            <div className="window-top"><span /><span /><span /><b>Nexus workspace</b><i>•••</i></div>
                            <div className="window-body">
                                <aside><div className="mini-logo"><Sparkles size={13} /></div><div className="mini-nav mini-nav--active">▦ Overview</div><div className="mini-nav">▤ Expenses</div><div className="mini-nav">✓ Approvals</div><div className="mini-nav">⚙ Settings</div></aside>
                                <div className="window-content"><div className="content-heading"><div><small>MONDAY, AUG 05</small><h3>Good morning, Alex</h3></div><div className="avatar">AW</div></div><div className="metric-grid"><div><small>TOTAL SPEND</small><strong>$48,290</strong><span className="positive">↗ 12.4%</span></div><div><small>IN REVIEW</small><strong>24</strong><span>Requests</span></div></div><div className="chart-card"><div><b>Spend overview</b><small>Last 30 days</small></div><div className="chart-bars"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></div><div className="approval-list"><div className="list-title"><b>Recent approvals</b><a href="#features">View all</a></div><div className="approval-row"><span className="person-dot">JM</span><div><b>Marketing offsite</b><small>Jordan Miller · Travel</small></div><strong>$2,450</strong><span className="status">Approved</span></div><div className="approval-row"><span className="person-dot person-dot--purple">RK</span><div><b>New equipment</b><small>Ravi Kumar · Hardware</small></div><strong>$1,200</strong><span className="status status--pending">Review</span></div></div></div>
                            </div>
                        </div>
                        <div className="floating-card"><div className="floating-icon"><Check size={17} /></div><div><small>APPROVAL COMPLETED</small><b>Marketing offsite <span>$2,450</span></b></div></div>
                    </div>
                </section>

                <section className="trusted-strip"><span>Every request gets</span><b>MANAGER REVIEW</b><b>ADMIN REVIEW</b><b>A FULL HISTORY</b></section>

                <section className="feature-section" id="features"><div className="section-intro"><div className="eyebrow">BUILT FOR CONTROL</div><h2>The core of enterprise spend</h2><p>What your team needs to submit, review and track expenses.</p></div><div className="capability-grid">{capabilities.map(({ icon: Icon, title, text }) => <article className="capability-card" key={title}><div className="capability-icon"><Icon size={21} /></div><h3>{title}</h3><p>{text}</p><a href="#security">Learn more <ChevronRight size={15} /></a></article>)}</div></section>

                <section className="workflow-section" id="security"><div className="workflow-card"><div className="workflow-panel"><div className="panel-top"><b><ScanLine size={16} /> New expense submission</b><span>Draft</span></div><div className="input-row"><div><small>AMOUNT</small><b>$ 0.00</b></div><div><small>CURRENCY</small><b>USD · US Dollar</b></div></div><div className="input-wide"><small>CATEGORY</small><b>Select a category</b></div><div className="input-wide"><small>APPROVAL CHAIN</small><b>Manager → Admin</b></div><div className="panel-buttons"><button>Save draft</button><button>Submit</button></div></div><div className="workflow-copy"><div className="eyebrow">FRICTIONLESS SUBMISSION</div><h2>Create expenses in seconds.</h2><p>Employees enter an amount, currency and category on mobile or web. Nexus routes the request to the right people automatically.</p><ul><li><Check size={16} /> Drafts stay private until submitted</li><li><Check size={16} /> Totals per currency, never mixed</li><li><Check size={16} /> Withdraw and correct while in review</li></ul></div></div></section>

                <section className="cta-section" id="pricing"><div className="eyebrow">READY WHEN YOU ARE</div><h2>Bring clarity to every dollar.</h2><p>A faster, more accountable way to manage expenses.</p><Link className="landing-button" to="/register">Register your company <ArrowRight size={17} /></Link><Link className="text-link" to="/login">Already have an account? Log in</Link></section>
            </main>
            <footer className="landing-footer"><Link to="/" className="landing-brand"><span className="landing-brand-mark"><Sparkles size={16} /></span><span>Nexus</span></Link><span>© 2026 Nexus Enterprise. Spend smarter.</span><div><a href="#product">Product</a><a href="#security">Security</a><a href="#features">Resources</a></div></footer>
        </div>
    );
}
