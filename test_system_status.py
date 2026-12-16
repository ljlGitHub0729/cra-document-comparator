import unittest
from unittest.mock import patch
class MetricTests(unittest.TestCase):
 def test_linux_memory_cpu_uptime(self):
  import system_status as status
  from pathlib import Path
  state={'tick':0}
  def read(path,*args,**kwargs):
   if str(path)=='/proc/meminfo':return 'MemTotal: 1000 kB\nMemAvailable: 400 kB\n'
   if str(path)=='/proc/uptime':return '90061.25 100.0'
   if str(path)=='/proc/stat':return 'cpu 100 0 0 100 0 0 0 0' if state['tick']==0 else 'cpu 150 0 0 150 0 0 0 0'
   raise OSError()
  with patch.object(status,'_cached',None),patch.object(status,'_previous',None),patch.object(status,'_stamp',0),patch.object(Path,'read_text',read),patch.object(status.time,'monotonic',side_effect=[10,20]):
   first=status.metrics();self.assertIsNone(first['cpuPercent'])
   self.assertEqual(first['memory']['percent'],60.0)
   self.assertEqual(first['uptimeSeconds'],90061)
   state['tick']=1
   self.assertEqual(status.metrics()['cpuPercent'],50.0)
 def test_unavailable_metrics(self):
  import system_status as status
  with patch.object(status,'_cached',None),patch('system_status.Path.read_text',side_effect=OSError):
   result=status.metrics()
   self.assertIsNone(result['memory']);self.assertIsNone(result['cpuPercent']);self.assertIsNone(result['uptimeSeconds'])
