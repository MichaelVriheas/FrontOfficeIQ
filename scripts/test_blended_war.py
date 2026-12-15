import unittest
from blended_war import attach
class WarTests(unittest.TestCase):
    def test_blend_scale(self):
        r={'franch_ID':'NYA','g_bat':'100','g_pitch':'0','bwar162':'8.1','pwar162':'','sched':'60'}
        s={}
        self.assertTrue(attach({('id',2020):[r]},'id',2020,{'NYA':'NYA'},s,None,{}))
        self.assertEqual(s['jb_war'],3.0)
        self.assertEqual(s['jb_war162'],8.1)
    def test_no_guess(self):
        s={}
        self.assertFalse(attach({('id',2020):[{'franch_ID':'BOS'}]},'id',2020,{'NYA':'NYA'},s,None,{}))
        self.assertEqual(s,{})
if __name__=='__main__': unittest.main()
