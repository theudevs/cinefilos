import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { catalogoApi, type Produto } from '../api/cinefilos';
import { useCheckout } from '../checkout/CheckoutProvider';
import { Action, ErrorState, Loading, commonStyles, money } from '../components/ScreenUi';
import { theme } from '../theme/theme';

function ProductImage({ uri, name }: { uri: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  const imageUri = uri?.trim();

  return imageUri && !failed
    ? <Image source={{ uri: imageUri }} resizeMode="cover" onError={() => setFailed(true)}
      accessibilityLabel={`Imagem de ${name}`} style={styles.image} />
    : <View accessible accessibilityRole="image" accessibilityLabel={`Imagem indisponível para ${name}`}
      style={[styles.image, styles.imageFallback]}>
      <Text style={styles.fallbackBrand}>CINÉFILOS</Text>
      <Text style={styles.fallbackText}>Sem imagem</Text>
    </View>;
}

export function ProdutosScreen({ onNext }: { onNext: () => void }) {
  const { draft, dispatch } = useCheckout();
  const [products, setProducts] = useState<Produto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setProducts(await catalogoApi.produtos()); }
    catch { setError('Não foi possível carregar os produtos.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return <ScrollView style={commonStyles.page} contentContainerStyle={commonStyles.content}>
    <Text style={commonStyles.title}>Lanches e combos</Text>
    <Text style={commonStyles.muted}>Adicione produtos ao ingresso ou continue sem lanches.</Text>
    {loading ? <Loading /> : error ? <ErrorState message={error} retry={() => void load()} /> : products.length === 0
      ? <Text style={commonStyles.muted}>Não há produtos disponíveis.</Text>
      : products.map((product) => {
        const quantity = draft.produtos.find((item) => item.produtoId === product.id)?.quantidade ?? 0;
        return <View key={product.id} style={commonStyles.card}>
          <ProductImage key={product.imagemUrl ?? ''} uri={product.imagemUrl} name={product.nome} />
          <Text style={commonStyles.heading}>{product.nome}</Text>
          <Text style={commonStyles.muted}>{product.tipo === 'COMBO' ? 'Combo' : product.tipo === 'BEBIDA' ? 'Bebida' : 'Alimento'} · {money(product.valorUnitario)}</Text>
          <View style={styles.quantity}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remover ${product.nome}`}
              accessibilityState={{ disabled: quantity === 0 }} disabled={quantity === 0}
              onPress={() => dispatch({ type: 'product', produtoId: product.id, quantity: quantity - 1 })}
              style={[styles.quantityButton, quantity === 0 && styles.quantityButtonDisabled]}>
              <Text style={styles.quantitySymbol}>−</Text>
            </Pressable>
            <Text accessibilityLabel={`${quantity} unidades de ${product.nome}`} style={styles.quantityCount}>{quantity}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Adicionar ${product.nome}`}
              onPress={() => dispatch({ type: 'product', produtoId: product.id, quantity: quantity + 1 })}
              style={styles.quantityButton}>
              <Text style={styles.quantitySymbol}>+</Text>
            </Pressable>
          </View>
        </View>;
      })}
    <Action label="Revisar pedido" disabled={loading || !!error} onPress={onNext} />
  </ScrollView>;
}

const styles = StyleSheet.create({
  image: { width: '100%', height: 180, borderRadius: theme.radius.sm },
  imageFallback: { backgroundColor: theme.colors.header, justifyContent: 'center', alignItems: 'center', gap: theme.spacing.xs },
  fallbackBrand: { color: theme.colors.background, fontWeight: '800', letterSpacing: 2 },
  fallbackText: { color: theme.colors.background, ...theme.typography.caption },
  quantity: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  quantityButton: { width: 44, height: 44, borderWidth: 1, borderColor: theme.colors.brand, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center' },
  quantityButtonDisabled: { opacity: 0.45 },
  quantitySymbol: { color: theme.colors.brand, fontSize: 26, lineHeight: 30, fontWeight: '700' },
  quantityCount: { ...theme.typography.body, color: theme.colors.text, minWidth: 32, textAlign: 'center', fontWeight: '700' },
});
