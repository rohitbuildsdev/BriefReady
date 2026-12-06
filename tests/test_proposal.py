from engine.core import proposal_run
from fastapi.testclient import TestClient
from api.app import app


def test_proposal_example():
    text = 'Build a modern website quickly'
    m = proposal_run(text)
    assert m['original'] == text
    assert {'Confirmed','Unclear','Missing'} == {f['kind'] for f in m['findings']}
    assert any(f['text'] == 'Build a website' for f in m['findings'] if f['kind']=='Confirmed')
    assert {f['text'] for f in m['findings'] if f['kind']=='Unclear'} >= {'modern','quickly'}
    assert all(not q['options'] for q in m['questions'])
    assert {s['id'] for s in m['sections']} == {'overview','requirements','unclear','missing','risks','deliverables','questions','original'}


def test_source_evidence_unicode_and_missing():
    text = '🌱 Build a five-page website.\r\nNo online payments. Maybe add a wishlist later.'
    m = proposal_run(text)
    for f in m['findings']:
        if f['kind'] == 'Missing':
            assert not f['evidence'] and f['question'].endswith('?')
        else:
            assert f['evidence']
            for e in f['evidence']:
                assert text[e['start']:e['end']] == e['quote']
    assert not any('wishlist' in f['text'] for f in m['findings'] if f['kind']=='Confirmed')
    assert 'No online payments' not in next(s['body'] for s in m['sections'] if s['id']=='deliverables')


def test_conflicting_scope():
    m=proposal_run('Build a website. It must have exactly 4 pages: Home, About, Products and Contact. We also need a Cart page and a Checkout page.')
    assert any('4 pages and 6' in f['text'] for f in m['findings'] if f['kind']=='Unclear')
    assert not any('exactly 4' in f['text'] for f in m['findings'] if f['kind']=='Confirmed')


def test_vague_only_not_confirmed():
    m=proposal_run('The website should be modern.')
    assert not any(f['kind']=='Confirmed' for f in m['findings'])


def test_api_contract():
    c=TestClient(app)
    res=c.post('/api/proposal',json={'text':'Build a booking website for students.'})
    assert res.status_code==200, res.text
    assert res.headers['cache-control']=='no-store'
    assert len(res.json()['sections'])==8
    assert c.post('/api/proposal',json={'text':' '}).status_code==422
    assert c.post('/api/proposal',json={'text':'x'*10001}).status_code==422
