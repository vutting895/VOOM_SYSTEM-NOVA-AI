//+------------------------------------------------------------------+
//| NOVA MT5 Tester Smoke EA                                         |
//| Infrastructure fixture only - not a production trading strategy |
//+------------------------------------------------------------------+
#property strict
#property version   "1.00"
#property description "Tester-only EMA crossover fixture for validating native MT5 Strategy Tester."

#include <Trade/Trade.mqh>

input group "=== Tester fixture ==="
input ENUM_TIMEFRAMES InpSignalTimeframe = PERIOD_M15;
input int             InpFastEMA = 9;
input int             InpSlowEMA = 21;
input double          InpVolume = 0.01;
input int             InpStopLossPoints = 500;
input int             InpTakeProfitPoints = 1000;
input ulong           InpMagic = 2026112901;

const string FIXTURE_COMMENT = "NOVA_TESTER_SMOKE_ONLY";

CTrade g_trade;
int g_fast_handle = INVALID_HANDLE;
int g_slow_handle = INVALID_HANDLE;
datetime g_last_bar = 0;

// This EA must fail initialization outside the native MT5 Strategy Tester.
bool IsNativeTester()
{
   return (MQLInfoInteger(MQL_TESTER) == 1);
}

bool ValidVolume(const double volume)
{
   const double min_volume = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   const double max_volume = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   const double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);

   if(min_volume <= 0.0 || max_volume < min_volume || step <= 0.0)
      return false;
   if(volume < min_volume || volume > max_volume)
      return false;

   const double steps = (volume - min_volume) / step;
   return (MathAbs(steps - MathRound(steps)) < 1.0e-7);
}

bool HasOpenPositionForSymbol()
{
   // The smoke fixture deliberately allows only one position on this symbol.
   return PositionSelect(_Symbol);
}

int OnInit()
{
   if(!IsNativeTester())
   {
      Print("NOVA_TESTER_SMOKE_BLOCKED: this EA is restricted to MT5 Strategy Tester.");
      return INIT_FAILED;
   }

   if(InpFastEMA < 2 || InpSlowEMA <= InpFastEMA ||
      InpStopLossPoints <= 0 || InpTakeProfitPoints <= 0 ||
      !ValidVolume(InpVolume))
   {
      Print("NOVA_TESTER_SMOKE_INVALID_INPUTS");
      return INIT_PARAMETERS_INCORRECT;
   }

   g_fast_handle = iMA(_Symbol, InpSignalTimeframe, InpFastEMA, 0, MODE_EMA, PRICE_CLOSE);
   g_slow_handle = iMA(_Symbol, InpSignalTimeframe, InpSlowEMA, 0, MODE_EMA, PRICE_CLOSE);

   if(g_fast_handle == INVALID_HANDLE || g_slow_handle == INVALID_HANDLE)
   {
      Print("NOVA_TESTER_SMOKE_INDICATOR_INIT_FAILED: ", GetLastError());
      return INIT_FAILED;
   }

   g_trade.SetExpertMagicNumber(InpMagic);
   g_trade.SetTypeFillingBySymbol(_Symbol);
   g_trade.SetAsyncMode(false);

   Print("NOVA_TESTER_SMOKE_READY",
         " | symbol=", _Symbol,
         " | timeframe=", EnumToString(InpSignalTimeframe),
         " | fastEMA=", InpFastEMA,
         " | slowEMA=", InpSlowEMA,
         " | volume=", DoubleToString(InpVolume, 2),
         " | testerOnly=true");

   return INIT_SUCCEEDED;
}

void OnDeinit(const int reason)
{
   if(g_fast_handle != INVALID_HANDLE)
      IndicatorRelease(g_fast_handle);
   if(g_slow_handle != INVALID_HANDLE)
      IndicatorRelease(g_slow_handle);

   Print("NOVA_TESTER_SMOKE_STOPPED | reason=", reason);
}

void OnTick()
{
   // Defense in depth: never enter the trade path outside Strategy Tester.
   if(!IsNativeTester())
      return;

   const datetime current_bar = iTime(_Symbol, InpSignalTimeframe, 0);
   if(current_bar <= 0 || current_bar == g_last_bar)
      return;
   g_last_bar = current_bar;

   if(BarsCalculated(g_fast_handle) < InpSlowEMA + 3 ||
      BarsCalculated(g_slow_handle) < InpSlowEMA + 3)
      return;

   double fast[2];
   double slow[2];

   // Copy the two most recent CLOSED bars: index 0 = older, index 1 = newer.
   if(CopyBuffer(g_fast_handle, 0, 1, 2, fast) != 2 ||
      CopyBuffer(g_slow_handle, 0, 1, 2, slow) != 2)
   {
      Print("NOVA_TESTER_SMOKE_BUFFER_NOT_READY: ", GetLastError());
      return;
   }

   if(HasOpenPositionForSymbol())
      return;

   MqlTick tick;
   if(!SymbolInfoTick(_Symbol, tick))
      return;

   const double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   const int digits = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);
   if(point <= 0.0 || tick.ask <= 0.0 || tick.bid <= 0.0)
      return;

   const bool bullish_cross = (fast[0] <= slow[0] && fast[1] > slow[1]);
   const bool bearish_cross = (fast[0] >= slow[0] && fast[1] < slow[1]);

   if(bullish_cross)
   {
      const double sl = NormalizeDouble(tick.ask - InpStopLossPoints * point, digits);
      const double tp = NormalizeDouble(tick.ask + InpTakeProfitPoints * point, digits);
      const bool ok = g_trade.Buy(InpVolume, _Symbol, 0.0, sl, tp, FIXTURE_COMMENT);
      Print("NOVA_TESTER_SMOKE_BUY",
            " | accepted=", ok,
            " | retcode=", g_trade.ResultRetcode(),
            " | description=", g_trade.ResultRetcodeDescription());
   }
   else if(bearish_cross)
   {
      const double sl = NormalizeDouble(tick.bid + InpStopLossPoints * point, digits);
      const double tp = NormalizeDouble(tick.bid - InpTakeProfitPoints * point, digits);
      const bool ok = g_trade.Sell(InpVolume, _Symbol, 0.0, sl, tp, FIXTURE_COMMENT);
      Print("NOVA_TESTER_SMOKE_SELL",
            " | accepted=", ok,
            " | retcode=", g_trade.ResultRetcode(),
            " | description=", g_trade.ResultRetcodeDescription());
   }
}

double OnTester()
{
   if(!IsNativeTester())
      return 0.0;

   const double net_profit = TesterStatistics(STAT_PROFIT);
   const double profit_factor = TesterStatistics(STAT_PROFIT_FACTOR);
   const double total_trades = TesterStatistics(STAT_TRADES);

   Print("NOVA_TESTER_SMOKE_RESULT",
         " | net_profit=", DoubleToString(net_profit, 2),
         " | profit_factor=", DoubleToString(profit_factor, 4),
         " | trades=", DoubleToString(total_trades, 0));

   // Optimization criterion is net profit for this infrastructure fixture only.
   return net_profit;
}
