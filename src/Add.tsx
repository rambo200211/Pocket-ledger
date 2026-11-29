import {useRef,useState} from 'react';
import dayjs from 'dayjs';
import Calendar from './Calendar';
import {KeyboardAvoidingView,Platform,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {SafeAreaView} from 'react-native-safe-area-context';
import {addEntry,addPaymentType,addTransfer,updateEntry,updateTransfer} from './database';
import {categories,defaultPaymentOptions,entryDateTimeFormat,EntryType,money,PaymentOption,PaymentType,Routes} from './model';
import {useLedger} from './useLedger';

function Choice({label,selected,onPress}: {label:string; selected:boolean; onPress:()=>void}) {
  return <Pressable accessibilityRole="button" accessibilityState={{selected}} onPress={onPress}
    className={selected?'rounded-full bg-teal-900 px-5 py-3':'rounded-full bg-white px-5 py-3'}>
    <Text className={selected?'font-semibold text-white':'text-stone-700'}>{label}</Text></Pressable>;
}
export default function Add({navigation,route}: NativeStackScreenProps<Routes,'Add'>) {
  const entry = route.params?.entry;
  const initialCategory = entry && entry.type !== 'transfer'
    ? categories[entry.type].includes(entry.category) ? entry.category : 'Other'
    : 'Food';
  const initialCustomCategory = entry && entry.type !== 'transfer' &&
    (entry.category === 'Other' || !categories[entry.type].includes(entry.category))
    ? entry.category : '';
  const [date,setDate] = useState(() => entry?.date ?? dayjs().format(entryDateTimeFormat));
  const [type,setType] = useState<EntryType>(entry?.type ?? 'expense');
  const [paymentType,setPaymentType] = useState<PaymentType>(entry?.payment_type ?? 'pocket');
  const [destinationType,setDestinationType] = useState<PaymentType>(entry?.to_payment_type ?? 'account');
  const [category,setCategory] = useState(initialCategory);
  const [customCategory,setCustomCategory] = useState(initialCustomCategory);
  const [amount,setAmount] = useState(entry ? String(entry.amount) : '');
  const [note,setNote] = useState(entry?.note ?? '');
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);
  const [paymentName,setPaymentName] = useState<string>();
  const [paymentError,setPaymentError] = useState('');
  const [addingPayment,setAddingPayment] = useState(false);
  const [newOptions,setNewOptions] = useState<PaymentOption[]>([]);
  const busy = useRef(false);
  const ledger = useLedger();
  const storedOptions = ledger.data?.paymentOptions ?? defaultPaymentOptions;
  const paymentOptions = [...storedOptions, ...newOptions.filter(option =>
    !storedOptions.some(stored => stored.id === option.id))];
  const paymentLabel = paymentOptions.find(option => option.id === paymentType)?.label ?? 'selected payment type';
  const amountValue = Number(amount.trim().replace(',', '.'));
  const balanceCutoff = dayjs().add(1,'month').startOf('month').format('YYYY-MM-DD');
  const previousTransferEffect = entry?.type === 'transfer' &&
    entry.date < balanceCutoff
    ? (entry.payment_type === paymentType ? entry.amount : 0) -
      (entry.to_payment_type === paymentType ? entry.amount : 0)
    : 0;
  const previousEntryEffect = entry && entry.type !== 'transfer' && entry.date < balanceCutoff &&
    entry.payment_type === paymentType
    ? entry.type === 'income' ? entry.amount : -entry.amount
    : 0;
  const availableBalance = (ledger.data?.balances[paymentType] ?? 0) +
    previousTransferEffect - previousEntryEffect;
  const insufficientFunds = (type === 'transfer' || type === 'expense') && Boolean(ledger.data) &&
    Number.isFinite(amountValue) && amountValue > 0 &&
    Math.round(amountValue * 100) > Math.round(availableBalance * 100);
  const shortfall = Math.max(0, Math.round(amountValue * 100) - Math.round(availableBalance * 100)) / 100;
  const saveDisabled = saving || insufficientFunds || paymentName !== undefined;
  async function createPaymentType() {
    if (busy.current || paymentName === undefined) return;
    busy.current = true;
    setAddingPayment(true);
    setPaymentError('');
    try {
      const option = await addPaymentType(paymentName);
      setNewOptions(options => [...options, option]);
      setPaymentType(option.id);
      setPaymentName(undefined);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setPaymentError(message.startsWith('Enter a payment type') || message.startsWith('A payment type')
        ? message : "Couldn't add this payment type. Please try again.");
    } finally {
      busy.current = false;
      setAddingPayment(false);
    }
  }

  async function save() {
    if (busy.current) return;
    const value = amount.trim().replace(',', '.');
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(value) || Number(value)<=0) {
      setError('Enter a positive amount with up to 10 digits and 2 decimal places.'); return;
    }
    const categoryValue = category === 'Other' ? customCategory.trim() : category;
    if (type !== 'transfer' && (!categoryValue || categoryValue.length > 50)) {
      setError(categoryValue ? 'Category must be 50 characters or fewer.' : 'Enter a category name.'); return;
    }
    if (type==='transfer' && paymentType===destinationType) {
      setError('Choose different payment types for the transfer.'); return;
    }
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      if (type === 'transfer') {
        if (entry) await updateTransfer(Math.abs(entry.id),value,paymentType,destinationType,note,date);
        else await addTransfer(value,paymentType,destinationType,note,date);
      } else if (entry) await updateEntry(entry.id,type,categoryValue,value,note,date,paymentType);
      else await addEntry(type,categoryValue,value,note,date,paymentType);
      if (navigation.isFocused()) navigation.pop(entry ? 2 : 1);
    }
    catch (saveError) {
      setError(saveError instanceof Error && saveError.message.startsWith('Insufficient balance')
        ? saveError.message
        : 'Couldn’t save this transaction. Please try again.');
    }
    finally { busy.current=false; setSaving(false); }
  }
  return <SafeAreaView edges={['bottom']} className="flex-1 bg-stone-50">
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS==='ios'?'padding':undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:22,gap:14}}>
        <View className="flex-row flex-wrap gap-2">{(entry
          ? [entry.type]
          : ['expense','income','transfer'] as EntryType[]).map(t=>
          <Choice key={t} label={t==='expense'?'Expense':t==='income'?'Income':'Transfer'} selected={type===t}
            onPress={()=>{
              if (busy.current) return;
              setType(t);
              setPaymentName(undefined);
              if(t!=='transfer') {
                setCategory(categories[t][0]);
                setCustomCategory('');
              }
            }}/>)}</View>
        <Text className="mt-3 font-semibold">Amount (LKR)</Text>
        <TextInput accessibilityLabel="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad"
          placeholder="0.00" className="rounded-2xl bg-white p-4 text-3xl"/>
        <Text className="font-semibold">{type==='transfer'?'From payment type':'Payment type'}</Text>
        <View className="flex-row flex-wrap gap-2">{paymentOptions.map(({id,label}) =>
          <Choice key={id} label={label} selected={paymentType===id} onPress={()=>{
            if (busy.current) return;
            if (id === destinationType) setDestinationType(paymentType);
            setPaymentType(id);
          }}/>)}</View>
        {type==='income' && (paymentName === undefined
          ? <Choice label="+ Add payment type" selected={false} onPress={()=>{
              if (busy.current) return;
              setPaymentName('');
              setPaymentError('');
            }}/>
          : <View className="gap-2 rounded-2xl bg-white p-3">
              <TextInput accessibilityLabel="Payment type name" placeholder="e.g. Savings"
                value={paymentName} onChangeText={setPaymentName} maxLength={40}
                editable={!addingPayment && !saving}
                className="rounded-xl bg-stone-100 p-3"/>
              {!!paymentError && <Text accessibilityRole="alert" className="text-rose-800">{paymentError}</Text>}
              <View className="flex-row flex-wrap gap-2">
                <Choice label={addingPayment ? 'Adding…' : 'Add payment type'} selected onPress={createPaymentType}/>
                <Choice label="Cancel" selected={false} onPress={()=>{
                  if (!busy.current) setPaymentName(undefined);
                }}/>
              </View>
            </View>)}
        {type==='transfer' && <>
          {!ledger.data && ledger.failed
            ? <Text accessibilityRole="alert" className="text-rose-800">Couldn’t load the available balance. Saving will still verify it.</Text>
            : <Text className="text-stone-600">{ledger.data
              ? `Available in ${paymentLabel}: ${money(availableBalance)}`
              : 'Checking available balance…'}</Text>}
        </>}
        {type === 'expense' && <>
          {!ledger.data && ledger.failed
            ? <Text accessibilityRole="alert" className="text-rose-800">
                Couldn’t load the available balance. Saving will still verify it.
              </Text>
            : <Text className="text-stone-600">{ledger.data
              ? `Available in ${paymentLabel}: ${money(availableBalance)}`
              : 'Checking available balance…'}</Text>}
        </>}
        {insufficientFunds && <Text accessibilityRole="alert" className="text-rose-800">
          Need {money(shortfall)} more in {paymentLabel} to make this payment.
        </Text>}
        {type==='transfer' && <>
          <Text className="font-semibold">To payment type</Text>
          <View className="flex-row flex-wrap gap-2">{paymentOptions.filter(option => option.id !== paymentType).map(({id,label}) =>
            <Choice key={id} label={label} selected={destinationType===id}
              onPress={()=>setDestinationType(id)}/>)}</View>
        </>}
        <Calendar date={date} onChange={setDate}/>
        {type!=='transfer' && <>
          <Text className="font-semibold">Category</Text>
          <View className="flex-row flex-wrap gap-2">{categories[type].map(c=><Choice key={c} label={c}
            selected={category===c} onPress={()=>{
              if (c === 'Other' && category !== 'Other') setCustomCategory('');
              setCategory(c);
            }}/>)}</View>
          {category === 'Other' && <TextInput accessibilityLabel="Custom category"
            value={customCategory} onChangeText={setCustomCategory} maxLength={50}
            placeholder="Enter a category" className="rounded-2xl bg-white p-4"/>}
        </>}
        <Text className="font-semibold">Note (optional)</Text>
        <TextInput accessibilityLabel="Note" value={note} onChangeText={setNote} multiline maxLength={500}
          placeholder="Add a note" className="min-h-20 rounded-2xl bg-white p-4" />
        {!!error && <Text accessibilityRole="alert" className="text-rose-800">{error}</Text>}
        <Pressable accessibilityRole="button" disabled={saveDisabled} onPress={save}
          className={insufficientFunds ? 'rounded-2xl bg-rose-700 p-4' : saveDisabled ? 'rounded-2xl bg-stone-300 p-4' : 'rounded-2xl bg-teal-900 p-4'}>
          <Text className={saveDisabled && !insufficientFunds
            ? 'text-center font-bold text-stone-600' : 'text-center font-bold text-white'}>
            {insufficientFunds ? 'Insufficient balance' : saving?'Saving…':entry?'Save changes':type==='transfer'?'Save transfer':'Save transaction'}
          </Text></Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
