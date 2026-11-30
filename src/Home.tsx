import { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import dayjs from 'dayjs';
import { useLedger } from './useLedger';
import { amount, Entry, PaymentType, Routes } from './model';
import { LoadState } from './components';

type HomeListRow =
  | { kind: 'day'; date: string; incomeCents: number; expenseCents: number }
  | { kind: 'entry'; entry: Entry };

export default function Home() {
  const nav = useNavigation<NativeStackNavigationProp<Routes>>();
  const [selectedMonth,setSelectedMonth] = useState<string>();
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const {data,monthLoading,failed,failureMessage,retry} = useLedger(selectedMonth);
  const missingMonth = Boolean(data && selectedMonth && data.month.month_key !== selectedMonth &&
    !data.history.some(month=>month.month_key===selectedMonth));
  useEffect(() => {
    if (missingMonth) setSelectedMonth(undefined);
  }, [missingMonth]);
  if (!data || failed) return <LoadState failed={failed} failureMessage={failureMessage} retry={retry}/>;
  const months = [data.month,...data.history];
  const m = months.find(month => month.month_key === selectedMonth) ?? data.month;
  const currentBalance = data.month.closing_balance;
  const balanceOptions = [...data.paymentOptions].sort((a,b) =>
    Number(b.id === 'account') - Number(a.id === 'account'));
  const paymentLabels = new Map(data.paymentOptions.map(({id,label}) => [id,label]));
  const paymentLabel = (id: PaymentType) => paymentLabels.get(id) ?? id;
  const rows: HomeListRow[] = [];
  let dayRow: Extract<HomeListRow, { kind: 'day' }> | undefined;
  for (const entry of monthLoading || missingMonth ? [] : data.recent) {
    const date = entry.date.slice(0, 10);
    if (!dayRow || dayRow.date !== date) {
      dayRow = { kind: 'day', date, incomeCents: 0, expenseCents: 0 };
      rows.push(dayRow);
    }
    if (entry.type === 'income') dayRow.incomeCents += Math.round(entry.amount * 100);
    if (entry.type === 'expense') dayRow.expenseCents += Math.round(entry.amount * 100);
    rows.push({ kind: 'entry', entry });
  }
  return <View className="flex-1 bg-stone-50">
    <Modal transparent visible={monthPickerOpen} animationType="fade" onRequestClose={() => setMonthPickerOpen(false)}>
      <View className="flex-1 justify-center bg-black/40 p-6">
        <View className="max-h-[75%] rounded-2xl bg-white p-4">
          <Text className="mb-2 text-xl font-bold">Choose month</Text>
          <FlatList data={months} keyExtractor={month => month.month_key}
            renderItem={({item}) => <Pressable accessibilityRole="button"
              accessibilityState={{selected: item.month_key === m.month_key}}
              className={item.month_key === m.month_key ? 'rounded-xl bg-teal-100 p-3' : 'p-3'}
              onPress={() => {
                setSelectedMonth(item.month_key === data.month.month_key ? undefined : item.month_key);
                setMonthPickerOpen(false);
              }}>
              <Text>{dayjs(item.month_key + '-01').format('MMMM YYYY')}</Text>
            </Pressable>}/>
          <Pressable accessibilityRole="button" onPress={() => setMonthPickerOpen(false)}>
            <Text className="p-3 text-center font-semibold text-teal-800">Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
    <FlatList data={rows} keyExtractor={item => item.kind === 'day'
      ? `day-${item.date}` : `entry-${item.entry.id}`} contentContainerStyle={{padding:20,paddingBottom:100}}
      ListHeaderComponent={<>
        <Pressable accessibilityRole="button" accessibilityHint="Opens the month picker"
          onPress={() => setMonthPickerOpen(true)} className="mb-3 flex-row items-center justify-between rounded-xl bg-white p-4">
          <Text className="font-semibold">{dayjs(m.month_key+'-01').format('MMMM YYYY')}</Text>
          <Text className="text-teal-800">Change month</Text>
        </Pressable>
        <View className="rounded-3xl bg-teal-950 p-6">
          <Text className="text-teal-100">Current balance</Text>
          <View className="my-3 flex-row items-end">
            <Text className="mb-0 mr-2 text-4xl font-bold text-teal-300">Rs.</Text>
            <Text className={`text-5xl font-bold ${currentBalance < 0 ? 'text-red-300' : currentBalance > 0 ? 'text-green-300' : 'text-white'}`}>
              {amount(currentBalance)}
            </Text>
          </View>
          <Text className="text-teal-100">Carried forward  {amount(data.month.opening_balance)}</Text>
          <View className="mt-4 gap-2 border-t border-teal-800 pt-3">
            {balanceOptions.map(({id,label}) =>
              <View key={id} className="flex-row flex-wrap justify-between gap-x-2">
                <Text className="text-sm text-teal-100">{id === 'account' ? 'Account balance' : label}</Text>
                <Text className="text-sm font-semibold text-white">{amount(data.balances[id] ?? 0)}</Text>
              </View>)}
          </View>
        </View>
        <View className="my-4 flex-row gap-3">
          <View className="flex-1 rounded-2xl bg-emerald-50 p-4"><Text>Income</Text><Text className="mt-1 font-bold text-emerald-800">{amount(m.total_income)}</Text></View>
          <View className="flex-1 rounded-2xl bg-rose-50 p-4"><Text>Expenses</Text><Text className="mt-1 font-bold text-rose-800">{amount(m.total_expense)}</Text></View>
        </View>
        <Text className="mb-3 mt-2 text-xl font-bold">Transactions</Text>
      </>}
      ListEmptyComponent={<Text className="rounded-2xl bg-white p-5 text-stone-600">{monthLoading ? 'Loading transactions…' : 'No transactions this month.'}</Text>}
      renderItem={({item}) => item.kind === 'day'
        ? <View className="mb-2 mt-2 flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl bg-stone-100 px-3 py-2">
            <Text className="text-sm font-semibold text-stone-700">{dayjs(item.date).format('D MMM YYYY')}</Text>
            <View className="flex-row flex-wrap gap-x-3">
              <Text className="text-xs font-semibold text-emerald-800">Income {amount(item.incomeCents / 100)}</Text>
              <Text className="text-xs font-semibold text-rose-800">Expenses {amount(item.expenseCents / 100)}</Text>
            </View>
          </View>
        : <Pressable accessibilityRole="button" onPress={() => nav.navigate('Transaction',{
            entry:item.entry, paymentLabel:paymentLabel(item.entry.payment_type),
            destinationLabel:item.entry.type==='transfer' ? paymentLabel(item.entry.to_payment_type) : undefined
          })} className="mb-2 flex-row items-center justify-between rounded-2xl bg-white p-4">
            <View className="mr-3 flex-1"><Text className="font-bold">{item.entry.type==='transfer'
                ? `${paymentLabel(item.entry.payment_type)} → ${paymentLabel(item.entry.to_payment_type)}`
                : item.entry.category}</Text>
              {!!item.entry.note && <Text className="text-xs text-stone-600">{item.entry.note}</Text>}</View>
            <Text className={item.entry.type==='transfer'?'font-bold text-teal-800':item.entry.type==='income'?'font-bold text-emerald-700':'font-bold text-rose-700'}>
                {item.entry.type==='income'?'+':item.entry.type==='expense'?'−':''}{amount(item.entry.amount)}</Text>
          </Pressable>}/>
    <Pressable accessibilityRole="button" accessibilityLabel="Add transaction" onPress={()=>nav.navigate('Add')}
      className="absolute bottom-5 right-5 h-16 w-16 items-center justify-center rounded-full bg-teal-800">
      <Text className="text-4xl text-white">+</Text></Pressable>
  </View>;
}
